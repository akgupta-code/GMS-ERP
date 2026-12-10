import { useCallback } from "react";
import { fetchTraceBlockOptions, fetchTraceLotOptions } from "@/fetchers/trace";
import { traceKeys } from "@/queries/trace/keys";

/** One trace picker's paged read and its key, bound to the current member. */
export function useTraceOptionSearch(kind: "block" | "lot", userId: string) {
  const fetcher = useCallback(
    (search: string, page: number, pageSize: number, signal: AbortSignal) =>
      kind === "block"
        ? fetchTraceBlockOptions(userId, search, page, pageSize, signal)
        : fetchTraceLotOptions(userId, search, page, pageSize, signal),
    [kind, userId]
  );
  const queryKey = useCallback(
    (search: string) =>
      kind === "block"
        ? traceKeys.blockOption(userId, search)
        : traceKeys.lotOption(userId, search),
    [kind, userId]
  );
  return { fetcher, queryKey };
}
