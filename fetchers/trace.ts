import { fetchClient } from "@/lib/api-utils";
import type { PagedOptions } from "@/types/paged-options";
import type {
  TraceBlockOption,
  TraceGraph,
  TraceLotOption,
  TracePickerOption,
  TraceQuarryFlow,
  TraceRecordMode,
} from "@/types/trace";

const ROUTE_SEGMENT: Record<TraceRecordMode, string> = { block: "blocks", lot: "lots" };

/** One trace graph; the caller's `signal` cancels a stale read when another record is picked. */
export function fetchTrace(
  mode: TraceRecordMode,
  userId: string,
  code: string,
  signal: AbortSignal
): Promise<TraceGraph> {
  return fetchClient(`/api/trace/${ROUTE_SEGMENT[mode]}/${encodeURIComponent(code)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

function fetchTraceOptions<T>(
  mode: TraceRecordMode,
  userId: string,
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
): Promise<PagedOptions<T>> {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    search,
  });
  return fetchClient<PagedOptions<T>>(
    `/api/trace/${ROUTE_SEGMENT[mode]}/search?${params.toString()}`,
    {
      cache: "no-store",
      headers: { "X-Expected-User-Id": userId },
      signal,
    }
  );
}

/** One page of the block picker's search. The read is capped at 20 matches by the server. */
export async function fetchTraceBlockOptions(
  userId: string,
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
): Promise<PagedOptions<TracePickerOption>> {
  const result = await fetchTraceOptions<TraceBlockOption>(
    "block",
    userId,
    search,
    page,
    pageSize,
    signal
  );
  return {
    rows: result.rows.map((row) => ({
      code: row.blockCode,
      detail: `${row.quarry} · ${row.colour}`,
    })),
    total: result.total,
  };
}

/** One page of the lot picker's search. The read is capped at 20 matches by the server. */
export async function fetchTraceLotOptions(
  userId: string,
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
): Promise<PagedOptions<TracePickerOption>> {
  const result = await fetchTraceOptions<TraceLotOption>(
    "lot",
    userId,
    search,
    page,
    pageSize,
    signal
  );
  return {
    rows: result.rows.map((row) => ({ code: row.lotCode, detail: row.name })),
    total: result.total,
  };
}

export interface TraceQuarryParams {
  from: string | null;
  quarry: string | null;
  to: string | null;
}

/** One quarry flow for the period; the caller's signal cancels a superseded period or quarry. */
export function fetchTraceQuarryFlow(
  userId: string,
  params: TraceQuarryParams,
  signal: AbortSignal
): Promise<TraceQuarryFlow> {
  const query = new URLSearchParams();
  if (params.quarry) query.set("quarry", params.quarry);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  const search = query.toString();
  return fetchClient(`/api/trace/quarry${search ? `?${search}` : ""}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
