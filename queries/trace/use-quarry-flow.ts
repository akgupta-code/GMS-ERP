import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchTraceQuarryFlow, type TraceQuarryParams } from "@/fetchers/trace";
import { traceKeys } from "@/queries/trace/keys";

/** One quarry flow; the last period stays while the next request loads. */
export function useQuarryFlow(userId: string, params: TraceQuarryParams, enabled = true) {
  return useQuery({
    enabled,
    placeholderData: enabled ? keepPreviousData : undefined,
    queryFn: ({ signal }) => fetchTraceQuarryFlow(userId, params, signal),
    queryKey: traceKeys.quarry(userId, params),
    staleTime: 30_000,
  });
}
