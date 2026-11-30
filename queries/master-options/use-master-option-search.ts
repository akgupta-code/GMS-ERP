import { type InfiniteData, useInfiniteQuery } from "@tanstack/react-query";
import { fetchMasterOptionPage } from "@/fetchers/master-options";
import { masterOptionKeys } from "@/queries/master-options/keys";
import type { MasterOptionPage, MasterOptionSearchParams } from "@/types/master-option";

/** A master list changes on a deliberate write, so a page stays fresh for a minute. */
export const MASTER_OPTION_STALE_TIME_MS = 60_000;

interface UseMasterOptionSearchOptions {
  /** Read only while the picker is open. */
  enabled?: boolean;
  /** The committed search and its filters; every field is part of the key. */
  params: MasterOptionSearchParams;
  userId: string;
}

/**
 * Pages one master list as the user searches and asks for more: a new search selects a new entry,
 * the first page loads when the picker opens, and the previous search's pages are never shown
 * beside the new one's rows.
 */
export function useMasterOptionSearch({
  enabled = true,
  params,
  userId,
}: UseMasterOptionSearchOptions) {
  return useInfiniteQuery<
    MasterOptionPage,
    Error,
    InfiniteData<MasterOptionPage>,
    readonly unknown[],
    number
  >({
    enabled,
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.rows.length, 0);
      return loaded < lastPage.total ? pages.length + 1 : undefined;
    },
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => fetchMasterOptionPage(userId, params, pageParam, signal),
    queryKey: masterOptionKeys.search(userId, params),
    staleTime: MASTER_OPTION_STALE_TIME_MS,
  });
}
