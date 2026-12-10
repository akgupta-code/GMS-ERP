import "server-only";
import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterRateErrorSpec, masterRateRpcError } from "@/lib/api/master-rate-errors";
import { parseMasterRateScheduleQuery } from "@/lib/api/master-rate-query";
import {
  authorizeMasterRead,
  authorizeMasterWrite,
  authorizeMemberRead,
  confirmMasterRead,
  confirmMemberRead,
} from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import {
  changeRowSchema,
  mapMasterRateChanges,
  mapMasterRatePeriods,
  mapMasterRateSchedules,
  mapMasterRateSummary,
  mapSaleCostNotes,
  periodRowSchema,
  saleCostRowSchema,
  scheduleRowSchema,
  summaryRowSchema,
  toMasterRateGuard,
} from "@/lib/mappers/master-rate";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  isCalendarDay,
  masterRateApplySchema,
  masterRateChangeSchema,
  powerCostApplySchema,
  powerCostChangeSchema,
} from "@/lib/validations/master-rate";
import type { MasterRatePeriod, RatedMasterKind } from "@/types/master-rate";

/*
 * The rate endpoints of the four masters and the two shared reads. Each route file calls one of
 * these with its path parameter. Reads check same-origin first, as the other read routes do; writes
 * use `authorizeMasterWrite`, which checks it too. The database decides every role and rule.
 */

const MAX_BODY_BYTES = 65_536;

interface OwnerRoute {
  /** The message for a missing master of this kind. */
  notFoundMessage: string;
  /** The route pattern, for the error log. */
  route: string;
}

const OWNER_ROUTES: Record<RatedMasterKind, OwnerRoute> = {
  consumable: {
    notFoundMessage: "Consumable not found.",
    route: "/api/consumables/[consumableId]/rates",
  },
  dressing: {
    notFoundMessage: "Dressing machine not found.",
    route: "/api/dressing-machines/[dressingMachineId]/rates",
  },
  power: {
    notFoundMessage: "Power cost not found.",
    route: "/api/power-cost/rates",
  },
  sawing: {
    notFoundMessage: "Sawing machine not found.",
    route: "/api/sawing-machines/[sawingMachineId]/rates",
  },
  transport: {
    notFoundMessage: "Transport rate not found.",
    route: "/api/transport-rates/[transportRateId]/rates",
  },
};

interface RpcFailure {
  code: string;
  message: string;
}

function specFor(kind: RatedMasterKind, unavailableMessage: string): MasterRateErrorSpec {
  return { notFoundMessage: OWNER_ROUTES[kind].notFoundMessage, unavailableMessage };
}

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

function forbidden() {
  return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
}

function failure(
  error: RpcFailure,
  spec: MasterRateErrorSpec,
  route: string,
  method: string,
  userId: string
) {
  return logDatabaseFailure(masterRateRpcError(error.code, error.message, spec), {
    error,
    method,
    route,
    userId,
  });
}

function unexpectedShape(
  spec: MasterRateErrorSpec,
  route: string,
  method: string,
  userId: string,
  name: string
) {
  logDatabaseError({
    error: { message: `${name} returned no usable rows` },
    method,
    route,
    userId,
  });
  return createErrorResponse("DATABASE_ERROR", spec.unavailableMessage, 500);
}

/** Periods per page: the latest page holds the scheduled and current periods plus recent past ones. */
const HISTORY_PAGE_SIZE = 10;
const HISTORY_PAGE_MAX = 50;

/** The page the history GET returns: newest first, and where the next older page starts. */
interface HistoryPage {
  cursor: string | null;
  hasOlder: boolean;
  periods: MasterRatePeriod[];
}

/**
 * The latest page: every scheduled period and the current one, then the most recent past periods
 * until the page holds `limit`. The current period is always on it.
 */
function latestPage(all: readonly MasterRatePeriod[], limit: number): HistoryPage {
  const fixed = all.filter((period) => period.status !== "past");
  const past = all.filter((period) => period.status === "past");
  const shownPast = past.slice(0, Math.max(0, limit - fixed.length));
  const shown = new Set([...fixed, ...shownPast].map((period) => period.id));
  return pageFrom(
    all.filter((period) => shown.has(period.id)),
    past.length > shownPast.length,
    shownPast.at(-1)?.effectiveOn ?? null
  );
}

/** The next older page: the past periods that start before `before`, newest first. */
function olderPage(all: readonly MasterRatePeriod[], before: string, limit: number): HistoryPage {
  const older = all.filter((period) => period.status === "past" && period.effectiveOn < before);
  const page = older.slice(0, limit);
  return pageFrom(page, older.length > page.length, page.at(-1)?.effectiveOn ?? null);
}

/** The cursor is the oldest past date on the page; a page with no past date falls back to its oldest. */
function pageFrom(
  periods: MasterRatePeriod[],
  hasOlder: boolean,
  pastCursor: string | null
): HistoryPage {
  const cursor = pastCursor ?? periods.at(-1)?.effectiveOn ?? null;
  return { cursor, hasOlder, periods };
}

/** `?limit=`: a whole number from 1 to the maximum, the page size when absent. Null when invalid. */
function parseLimit(raw: string | null): number | null {
  if (raw === null) {
    return HISTORY_PAGE_SIZE;
  }
  const limit = Number(raw);
  return Number.isInteger(limit) && limit >= 1 && limit <= HISTORY_PAGE_MAX ? limit : null;
}

/**
 * `GET …/rates`: one master's dated rows, newest first, as a page of at most ten. `?before=<day>`
 * reads the next older page; `?startsOn=<day>` returns the period that starts on that day, if any
 * (never the floor). With `startsOn`, `before` and `limit` are still validated when present, then
 * ignored. `?include=changes` adds the change ledger to the latest page only. The trimming happens
 * here, so the browser never receives the whole history up front. Administrators only.
 */
export async function readMasterRateHistory(
  request: Request,
  kind: RatedMasterKind,
  ownerId: string
): Promise<Response> {
  if (!isSameOriginRead(request)) return forbidden();
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;
  const { route, notFoundMessage } = OWNER_ROUTES[kind];
  if (!isUuid(ownerId)) {
    return createErrorResponse("NOT_FOUND", notFoundMessage, 404);
  }
  const { userId } = authorization.session;
  const spec = specFor(kind, "The rates could not be loaded.");
  return historyResponse(request, kind, ownerId, route, spec, userId);
}

/** The power master's one row, as `master_rates(p_power => true)` returns it. */
const powerRowSchema = z.object({ id: z.uuid(), kind: z.literal("power") });

/**
 * `GET /api/power-cost/rates`: the factory-wide power master's dated rows. The route resolves the
 * singleton's id itself, so the browser names no owner. Administrators only, as the four masters.
 */
export async function readPowerCostHistory(request: Request): Promise<Response> {
  if (!isSameOriginRead(request)) return forbidden();
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;
  const { userId } = authorization.session;
  const { route } = OWNER_ROUTES.power;
  const spec = specFor("power", "The rates could not be loaded.");

  const supabase = await createServerSupabaseClient();
  const owner = await supabase.rpc("master_rates", { p_power: true });
  if (owner.error) return failure(owner.error, spec, route, request.method, userId);

  const rows = z.array(powerRowSchema).safeParse(owner.data);
  if (!rows.success) {
    return unexpectedShape(spec, route, request.method, userId, "master_rates");
  }
  const [power] = rows.data;
  if (!power) {
    return createErrorResponse("NOT_FOUND", spec.notFoundMessage, 404);
  }
  return historyResponse(request, "power", power.id, route, spec, userId);
}

/** The page of a master's dated rows both history reads answer with. */
async function historyResponse(
  request: Request,
  kind: RatedMasterKind,
  ownerId: string,
  route: string,
  spec: MasterRateErrorSpec,
  userId: string
): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const before = params.get("before");
  const startsOn = params.get("startsOn");
  const limit = parseLimit(params.get("limit"));
  if (
    limit === null ||
    (before !== null && !isCalendarDay(before)) ||
    (startsOn !== null && !isCalendarDay(startsOn))
  ) {
    return createErrorResponse("VALIDATION_ERROR", "Check the rate request.", 400);
  }
  const withChanges = params.get("include") === "changes" && before === null && startsOn === null;

  const supabase = await createServerSupabaseClient();
  const [periods, changes, recheck] = await Promise.all([
    supabase.rpc("master_rate_history", { p_kind: kind, p_owner_id: ownerId }),
    withChanges
      ? supabase.rpc("master_rate_change_history", { p_kind: kind, p_owner_id: ownerId })
      : null,
    confirmMasterRead(userId),
  ]);
  if (recheck) return recheck;
  if (periods.error) return failure(periods.error, spec, route, request.method, userId);
  if (changes?.error) return failure(changes.error, spec, route, request.method, userId);

  const periodRows = z.array(periodRowSchema).safeParse(periods.data);
  const changeRows = changes ? z.array(changeRowSchema).safeParse(changes.data) : null;
  if (!periodRows.success || (changeRows !== null && !changeRows.success)) {
    return unexpectedShape(spec, route, request.method, userId, "master_rate_history");
  }
  const all = mapMasterRatePeriods(periodRows.data).sort((a, b) =>
    b.effectiveOn.localeCompare(a.effectiveOn)
  );
  if (startsOn !== null) {
    const period = all.find((item) => !item.isFloor && item.effectiveOn === startsOn) ?? null;
    return createSuccessResponse({ period });
  }
  const page = before === null ? latestPage(all, limit) : olderPage(all, before, limit);
  const body = {
    cursor: page.cursor,
    hasOlder: page.hasOlder,
    periods: page.periods,
    total: all.length,
  };
  if (changeRows?.success) {
    return createSuccessResponse({ ...body, changes: mapMasterRateChanges(changeRows.data) });
  }
  return createSuccessResponse(body);
}

/** `POST …/rates/preview`: the figures a change would produce. Nothing is kept. */
export async function previewMasterRate(
  request: Request,
  kind: RatedMasterKind,
  ownerId: string
): Promise<Response> {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;
  const { route, notFoundMessage } = OWNER_ROUTES[kind];
  if (!isUuid(ownerId)) {
    return createErrorResponse("NOT_FOUND", notFoundMessage, 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge) {
    return createErrorResponse("VALIDATION_ERROR", "Rate change request is too large.", 413);
  }
  const parsed = masterRateChangeSchema(kind).safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid rate change."
    );
  }

  const { userId } = authorization.session;
  const change = parsed.data;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("preview_master_rate_change", {
    p_action: change.action,
    p_effective_on: change.effectiveOn,
    p_expected_version: change.expectedVersion,
    p_kind: kind,
    p_owner_id: ownerId,
    p_period_id: change.periodId,
    p_rate: change.rate,
  });
  const spec = specFor(kind, "The rate change could not be previewed.");
  if (error) return failure(error, spec, `${route}/preview`, request.method, userId);

  const summary = summaryRowSchema.safeParse(data);
  if (!summary.success) {
    return unexpectedShape(
      spec,
      `${route}/preview`,
      request.method,
      userId,
      "preview_master_rate_change"
    );
  }
  return createSuccessResponse(mapMasterRateSummary(summary.data));
}

/**
 * `POST …/rates/apply`: the same change, kept. The body carries the preview's summary as `guard`;
 * the database refuses the whole change if the figures no longer match it.
 */
export async function applyMasterRate(
  request: Request,
  kind: RatedMasterKind,
  ownerId: string
): Promise<Response> {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;
  const { route, notFoundMessage } = OWNER_ROUTES[kind];
  if (!isUuid(ownerId)) {
    return createErrorResponse("NOT_FOUND", notFoundMessage, 404);
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge) {
    return createErrorResponse("VALIDATION_ERROR", "Rate change request is too large.", 413);
  }
  const parsed = masterRateApplySchema(kind).safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid rate change."
    );
  }

  const { userId } = authorization.session;
  const change = parsed.data;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("apply_master_rate_change", {
    p_action: change.action,
    p_effective_on: change.effectiveOn,
    p_expected_version: change.expectedVersion,
    p_guard: toMasterRateGuard(change.guard),
    p_kind: kind,
    p_owner_id: ownerId,
    p_period_id: change.periodId,
    p_rate: change.rate,
  });
  const spec = specFor(kind, "The rate change could not be saved.");
  if (error) return failure(error, spec, `${route}/apply`, request.method, userId);

  const summary = summaryRowSchema.safeParse(data);
  if (!summary.success) {
    return unexpectedShape(
      spec,
      `${route}/apply`,
      request.method,
      userId,
      "apply_master_rate_change"
    );
  }
  return createSuccessResponse(mapMasterRateSummary(summary.data));
}

/** `POST /api/power-cost/rates/preview`: the figures a power change would produce. Nothing is kept. */
export async function previewPowerCost(request: Request): Promise<Response> {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge) {
    return createErrorResponse("VALIDATION_ERROR", "Rate change request is too large.", 413);
  }
  const parsed = powerCostChangeSchema().safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid rate change."
    );
  }

  const { userId } = authorization.session;
  const change = parsed.data;
  const route = `${OWNER_ROUTES.power.route}/preview`;
  const spec = specFor("power", "The rate change could not be previewed.");
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("preview_power_cost_change", {
    p_action: change.action,
    p_effective_on: change.effectiveOn,
    p_expected_version: change.expectedVersion,
    p_fixed_amount: change.fixedAmount,
    p_period_id: change.periodId,
    p_production_estimate: change.productionEstimate,
    p_variable_rate: change.variableRate,
  });
  if (error) return failure(error, spec, route, request.method, userId);

  const summary = summaryRowSchema.safeParse(data);
  if (!summary.success) {
    return unexpectedShape(spec, route, request.method, userId, "preview_power_cost_change");
  }
  return createSuccessResponse(mapMasterRateSummary(summary.data));
}

/**
 * `POST /api/power-cost/rates/apply`: the same power change, kept. The body carries the preview's
 * summary as `guard`; the database refuses the whole change if the figures no longer match it.
 */
export async function applyPowerCost(request: Request): Promise<Response> {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge) {
    return createErrorResponse("VALIDATION_ERROR", "Rate change request is too large.", 413);
  }
  const parsed = powerCostApplySchema().safeParse(body);
  if (!parsed.success) {
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid rate change."
    );
  }

  const { userId } = authorization.session;
  const change = parsed.data;
  const route = `${OWNER_ROUTES.power.route}/apply`;
  const spec = specFor("power", "The rate change could not be saved.");
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("apply_power_cost_change", {
    p_action: change.action,
    p_effective_on: change.effectiveOn,
    p_expected_version: change.expectedVersion,
    p_fixed_amount: change.fixedAmount,
    p_guard: toMasterRateGuard(change.guard),
    p_period_id: change.periodId,
    p_production_estimate: change.productionEstimate,
    p_variable_rate: change.variableRate,
  });
  if (error) return failure(error, spec, route, request.method, userId);

  const summary = summaryRowSchema.safeParse(data);
  if (!summary.success) {
    return unexpectedShape(spec, route, request.method, userId, "apply_power_cost_change");
  }
  return createSuccessResponse(mapMasterRateSummary(summary.data));
}

/**
 * `GET /api/master-rate-schedules`: the dated rows of the masters a draft names. Any active member
 * may read it; the database returns no rows to anyone but an administrator.
 */ export async function readMasterRateSchedules(request: Request): Promise<Response> {
  if (!isSameOriginRead(request)) return forbidden();
  const authorization = await authorizeMemberRead(request);
  if (authorization.error) return authorization.error;
  const query = parseMasterRateScheduleQuery(new URL(request.url).searchParams);
  if (query === null) {
    return createErrorResponse("VALIDATION_ERROR", "Invalid master rate schedule parameters.");
  }

  const { userId } = authorization.session;
  const route = "/api/master-rate-schedules";
  const spec = {
    notFoundMessage: "Master not found.",
    unavailableMessage: "Rates could not be loaded.",
  };
  const supabase = await createServerSupabaseClient();
  const [result, recheck] = await Promise.all([
    supabase.rpc("master_rate_schedules", {
      p_carrier: query.carrierId,
      p_consumables: query.consumableIds,
      p_dressing: query.dressingIds,
      p_power: query.power,
      p_quarry: query.quarryId,
      p_sawing: query.sawingIds,
    }),
    confirmMemberRead(userId),
  ]);
  if (recheck) return recheck;
  if (result.error) return failure(result.error, spec, route, request.method, userId);

  const rows = z.array(scheduleRowSchema).safeParse(result.data);
  if (!rows.success) {
    return unexpectedShape(spec, route, request.method, userId, "master_rate_schedules");
  }
  return createSuccessResponse({ rows: mapMasterRateSchedules(rows.data) });
}

/** `GET /api/sales/{saleId}/cost-notes`: each dispatched slab's cost at sale and now. Administrators only. */
export async function readSaleCostNotes(request: Request, saleId: string): Promise<Response> {
  if (!isSameOriginRead(request)) return forbidden();
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;
  if (!isUuid(saleId)) {
    return createErrorResponse("NOT_FOUND", "Sale not found.", 404);
  }

  const { userId } = authorization.session;
  const route = "/api/sales/[saleId]/cost-notes";
  const spec = {
    notFoundMessage: "Sale not found.",
    unavailableMessage: "Sale costs could not be loaded.",
  };
  const supabase = await createServerSupabaseClient();
  const [result, recheck] = await Promise.all([
    supabase.rpc("sale_cost_notes", { p_sale_id: saleId }),
    confirmMasterRead(userId),
  ]);
  if (recheck) return recheck;
  if (result.error) return failure(result.error, spec, route, request.method, userId);

  const rows = z.array(saleCostRowSchema).safeParse(result.data);
  if (!rows.success) {
    return unexpectedShape(spec, route, request.method, userId, "sale_cost_notes");
  }
  return createSuccessResponse({ rows: mapSaleCostNotes(rows.data) });
}
