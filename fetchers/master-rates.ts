import { fetchClient } from "@/lib/api-utils";
import { masterRatePath } from "@/lib/masters/master-rates";
import type {
  MasterRateApplyInput,
  MasterRateChangeInput,
  MasterRateHistory,
  MasterRatePeriodLookup,
  MasterRateSchedulePeriod,
  MasterRateScheduleQuery,
  MasterRateSummary,
  PowerCostApplyInput,
  PowerCostChangeInput,
  RatedMasterKind,
  SaleCostNote,
} from "@/types/master-rate";

/** One page of a master's dated rows, newest first. `before` reads the older page after a cursor. */
export function fetchMasterRateHistory(
  userId: string,
  kind: RatedMasterKind,
  ownerId: string,
  before: string | null,
  signal?: AbortSignal
): Promise<MasterRateHistory> {
  const query = before === null ? "" : `?before=${encodeURIComponent(before)}`;
  return fetchClient(`${masterRatePath(kind, ownerId)}${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** The period that starts on a day, if one does (never the floor). */
export function fetchMasterRatePeriodOn(
  userId: string,
  kind: RatedMasterKind,
  ownerId: string,
  day: string,
  signal?: AbortSignal
): Promise<MasterRatePeriodLookup> {
  return fetchClient(`${masterRatePath(kind, ownerId)}?startsOn=${encodeURIComponent(day)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/** The figures a proposed change would produce. Nothing is saved. */
export function previewMasterRateChange(
  userId: string,
  kind: RatedMasterKind,
  ownerId: string,
  input: MasterRateChangeInput
): Promise<MasterRateSummary> {
  return fetchClient(`${masterRatePath(kind, ownerId)}/preview`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

/** Saves the change. The guard is the preview's summary; a changed figure refuses the whole change. */
export function applyMasterRateChange(
  userId: string,
  kind: RatedMasterKind,
  ownerId: string,
  input: MasterRateApplyInput
): Promise<MasterRateSummary> {
  return fetchClient(`${masterRatePath(kind, ownerId)}/apply`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

/** The figures a proposed power change would produce. Nothing is saved. */
export function previewPowerCostChange(
  userId: string,
  input: PowerCostChangeInput
): Promise<MasterRateSummary> {
  return fetchClient(`${masterRatePath("power", "")}/preview`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

/** Saves the power change. The guard is the preview's summary; a changed figure refuses the change. */
export function applyPowerCostChange(
  userId: string,
  input: PowerCostApplyInput
): Promise<MasterRateSummary> {
  return fetchClient(`${masterRatePath("power", "")}/apply`, {
    body: JSON.stringify(input),
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

/** The dated rows of the masters a draft names. Members receive none. */
export async function fetchMasterRateSchedules(
  userId: string,
  query: MasterRateScheduleQuery,
  signal?: AbortSignal
): Promise<MasterRateSchedulePeriod[]> {
  const params = new URLSearchParams();
  for (const id of query.dressingIds) params.append("dressing", id);
  for (const id of query.sawingIds) params.append("sawing", id);
  for (const id of query.consumableIds) params.append("consumable", id);
  if (query.carrierId && query.quarryId) {
    params.set("carrier", query.carrierId);
    params.set("quarry", query.quarryId);
  }
  if (query.power) params.set("power", "1");
  const { rows } = await fetchClient<{ rows: MasterRateSchedulePeriod[] }>(
    `/api/master-rate-schedules?${params}`,
    {
      cache: "no-store",
      headers: { "X-Expected-User-Id": userId },
      signal,
    }
  );
  return rows;
}

/** Each dispatched slab's cost at sale and now. Administrators only. */
export async function fetchSaleCostNotes(
  userId: string,
  saleId: string,
  signal?: AbortSignal
): Promise<SaleCostNote[]> {
  const { rows } = await fetchClient<{ rows: SaleCostNote[] }>(`/api/sales/${saleId}/cost-notes`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
  return rows;
}
