import { z } from "zod";
import { PROCESSING_STAGES } from "@/constants/consumables";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProcessingOverviewPeriod } from "@/types/processing-overview";

const DATE_VALUE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const blockSchema = z.object({
  area: z.string(),
  block_code: z.string(),
  consumables: z.array(z.string()),
  slab_count: z.number().int().nonnegative(),
});

/** A waiting block also carries the slabs the shortcut selects, in the form's order. */
const pendingBlockSchema = blockSchema.extend({ slab_codes: z.array(z.string()) });

const stageSchema = z.object({
  pending: z.array(pendingBlockSchema),
  recent: z.array(blockSchema),
  stage: z.enum(PROCESSING_STAGES),
});

const overviewSchema = z.object({
  stages: z.array(stageSchema),
});

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/**
 * Only `period`, and `today` with the `today` period, each at most once. `today` is the caller's
 * local calendar date, never the database's.
 */
function parsePeriod(
  params: URLSearchParams
): { period: ProcessingOverviewPeriod; today: string | null } | null {
  for (const key of params.keys()) {
    if ((key !== "period" && key !== "today") || params.getAll(key).length > 1) {
      return null;
    }
  }
  const period = params.get("period");
  if (period !== "latest" && period !== "today") {
    return null;
  }
  const today = params.get("today");
  if (period === "latest") {
    return today === null ? { period, today: null } : null;
  }
  if (today === null || !DATE_VALUE_PATTERN.test(today) || !z.iso.date().safeParse(today).success) {
    return null;
  }
  return { period, today };
}

function toBlock(row: z.infer<typeof blockSchema>) {
  return {
    area: row.area,
    blockCode: row.block_code,
    consumables: row.consumables,
    slabCount: row.slab_count,
  };
}

function toPendingBlock(row: z.infer<typeof pendingBlockSchema>) {
  return { ...toBlock(row), slabCodes: row.slab_codes };
}

export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const period = parsePeriod(new URL(request.url).searchParams);
  if (period === null) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid processing overview parameters.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_processing_overview", {
      p_period: period.period,
      p_today: period.today,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "get_processing_overview returned no data" },
      method: request.method,
      route: "/api/processing/overview",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The processing overview could not be loaded.", 500)
    );
  }

  const overview = overviewSchema.safeParse(data);
  if (!overview.success) {
    logDatabaseError({
      error: { message: "get_processing_overview returned no usable body" },
      method: request.method,
      route: "/api/processing/overview",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The processing overview could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse({
      stages: overview.data.stages.map((stage) => ({
        pending: stage.pending.map(toPendingBlock),
        recent: stage.recent.map(toBlock),
        stage: stage.stage,
      })),
    })
  );
}
