import { useCallback } from "react";
import { fetchTraceBlockOptions } from "@/fetchers/trace";
import { traceKeys } from "@/queries/trace/keys";

/** The block picker's paged read and its key, bound to the current member. */
export function useTraceBlockSearch(userId: string) {
  const fetcher = useCallback(
    (search: string, page: number, pageSize: number, signal: AbortSignal) =>
      fetchTraceBlockOptions(userId, search, page, pageSize, signal),
    [userId]
  );
  const queryKey = useCallback((search: string) => traceKeys.blockOption(userId, search), [userId]);
  return { fetcher, queryKey };
}
