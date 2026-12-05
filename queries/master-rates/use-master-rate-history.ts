import { type InfiniteData, type QueryKey, useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchMasterRateHistory } from "@/fetchers/master-rates";
import { masterRateKeys } from "@/queries/master-rates/keys";
import type { MasterRateHistory, RatedMasterKind } from "@/types/master-rate";

/**
 * A master's dated rows, newest first, one page at a time. The first page is the latest ten periods;
 * `loadOlder` reads the next page. The cache is shared across expand, collapse and the form's steps,
 * and a save or refusal refetches it through the invalidation.
 */
export function useMasterRateHistory(userId: string, kind: RatedMasterKind, ownerId: string) {
  const query = useInfiniteQuery<
    MasterRateHistory,
    Error,
    InfiniteData<MasterRateHistory, string | null>,
    QueryKey,
    string | null
  >({
    enabled: ownerId !== "",
    getNextPageParam: (page) => (page.hasOlder ? page.cursor : undefined),
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) =>
      fetchMasterRateHistory(userId, kind, ownerId, pageParam, signal),
    queryKey: masterRateKeys.history(userId, kind, ownerId),
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const pages = query.data?.pages;
  const periods = useMemo(() => (pages ?? []).flatMap((page) => page.periods), [pages]);
  return {
    error: query.error,
    hasOlder: hasNextPage,
    isPending: query.isPending,
    loadingOlder: isFetchingNextPage,
    loadOlder: () => {
      fetchNextPage().catch(() => undefined);
    },
    periods,
    refetch: query.refetch,
    total: pages?.[0]?.total ?? 0,
  };
}
