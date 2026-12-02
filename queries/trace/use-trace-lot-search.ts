import { useCallback } from "react";
import { fetchTraceLotOptions } from "@/fetchers/trace";
import { traceKeys } from "@/queries/trace/keys";

/** The lot picker's paged read and its key, bound to the current member. */
export function useTraceLotSearch(userId: string) {
  const fetcher = useCallback(
    (search: string, page: number, pageSize: number, signal: AbortSignal) =>
      fetchTraceLotOptions(userId, search, page, pageSize, signal),
    [userId]
  );
  const queryKey = useCallback((search: string) => traceKeys.lotOption(userId, search), [userId]);
  return { fetcher, queryKey };
}
