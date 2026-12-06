import { useInfiniteQuery } from "@tanstack/react-query";
import { DAYBOOK_HISTORY_DEFAULT_PAGE_SIZE } from "@/constants/daybook";
import { fetchDaybookHistory } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";
import type { DaybookHistoryPage, DaybookHistoryParams } from "@/types/daybook";

/** The search and filters of a History read. The page is the query's own. */
export type DaybookHistoryFeedFilters = Omit<DaybookHistoryParams, "page" | "pageSize">;

/**
 * History's done entries, loaded one page at a time as the list is scrolled. Pages are numbered from
 * 1, and the next is requested while the loaded rows are fewer than the total. A changed filter or
 * search starts a new read with no data, so the list shows its loader until the result arrives.
 */
export function useDaybookHistoryFeed(userId: string, filters: DaybookHistoryFeedFilters) {
  const params = { ...filters, pageSize: DAYBOOK_HISTORY_DEFAULT_PAGE_SIZE };
  return useInfiniteQuery({
    getNextPageParam: (lastPage: DaybookHistoryPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.rows.length, 0);
      return lastPage.rows.length > 0 && loaded < lastPage.total ? allPages.length + 1 : undefined;
    },
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      fetchDaybookHistory(userId, { ...params, page: pageParam }, signal),
    queryKey: daybookKeys.historyFeed(userId, params),
  });
}
