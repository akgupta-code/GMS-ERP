import { useInfiniteQuery } from "@tanstack/react-query";
import { DAYBOOK_FEED_DEFAULT_LIMIT } from "@/constants/daybook";
import { fetchDaybookFeed } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";
import type { DaybookFeedCursor, DaybookFeedFilters, DaybookFeedPage } from "@/types/daybook";

/**
 * The pending feed, newest first, loaded one page at a time as the list is scrolled. A page's `nextCursor` is
 * the keyset position of its last row; `null` means the feed has no older pages. A changed filter or
 * search starts a new read with no data, so the feed shows its loader until the result arrives.
 */
export function useDaybookFeed(
  userId: string,
  filters: DaybookFeedFilters,
  limit: number = DAYBOOK_FEED_DEFAULT_LIMIT
) {
  return useInfiniteQuery({
    getNextPageParam: (lastPage: DaybookFeedPage) => lastPage.nextCursor,
    initialPageParam: undefined as DaybookFeedCursor | undefined,
    queryFn: ({ pageParam, signal }) => fetchDaybookFeed(userId, limit, pageParam, filters, signal),
    queryKey: daybookKeys.feedPages(userId, limit, filters),
  });
}
