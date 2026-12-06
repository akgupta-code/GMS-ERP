import { type InfiniteData, useMutation, useQueryClient } from "@tanstack/react-query";
import { recordDaybookView } from "@/fetchers/daybook";
import { detailAfterView, entryAfterView, keepsAttention } from "@/lib/daybook/entry-view";
import { daybookKeys } from "@/queries/daybook/keys";
import { invalidateWrite } from "@/queries/invalidation";
import type {
  DaybookEntry,
  DaybookEntryDetail,
  DaybookFeedCursor,
  DaybookFeedFilters,
  DaybookFeedPage,
  DaybookHistoryPage,
  DaybookViewed,
} from "@/types/daybook";

type FeedData = InfiniteData<DaybookFeedPage, DaybookFeedCursor | undefined>;
type HistoryData = InfiniteData<DaybookHistoryPage, number>;

export interface DaybookViewInput {
  /**
   * Set after an administrator's own edit. The edit's refresh of the lists may still be in flight, and
   * its answer could land after this view and undo the flags, so the lists are read again instead.
   */
  afterEdit?: boolean;
  entryId: string;
}

/** The viewed entry's row in one feed page, dropped from a filtered page it no longer matches. */
function feedAfterView(
  data: FeedData,
  entryId: string,
  attention: DaybookFeedFilters["attention"]
): FeedData {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      rows: page.rows.flatMap((row): DaybookEntry[] => {
        if (row.id !== entryId) return [row];
        const next = entryAfterView(row);
        return keepsAttention(next, attention) ? [next] : [];
      }),
    })),
  };
}

/**
 * Records this administrator's view. An open takes the view's result into the cached rows, History and
 * the open detail, and reads only the attention counts again. After an edit the lists are read again, as
 * the edit's own refresh does not know about the view.
 */
export function useRecordDaybookView(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId }: DaybookViewInput) => recordDaybookView(userId, entryId),
    onSuccess: async (viewed: DaybookViewed, { afterEdit = false, entryId }: DaybookViewInput) => {
      if (afterEdit) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: daybookKeys.feed(userId) }),
          queryClient.invalidateQueries({ queryKey: daybookKeys.history(userId) }),
          queryClient.invalidateQueries({ queryKey: daybookKeys.details(userId) }),
          queryClient.invalidateQueries({ queryKey: daybookKeys.attentionCounts(userId) }),
        ]);
        return;
      }
      const { contentRevision } = viewed;
      for (const query of queryClient
        .getQueryCache()
        .findAll({ queryKey: daybookKeys.feed(userId) })) {
        // A feed page's key ends with its filters.
        const { attention } = query.queryKey.at(-1) as DaybookFeedFilters;
        queryClient.setQueryData<FeedData>(query.queryKey, (data) =>
          data ? feedAfterView(data, entryId, attention) : data
        );
      }
      for (const query of queryClient
        .getQueryCache()
        .findAll({ queryKey: daybookKeys.history(userId) })) {
        queryClient.setQueryData<HistoryData>(query.queryKey, (data) =>
          data
            ? {
                ...data,
                pages: data.pages.map((page) => ({
                  ...page,
                  rows: page.rows.map((row) => (row.id === entryId ? entryAfterView(row) : row)),
                })),
              }
            : data
        );
      }
      const detailKey = daybookKeys.detail(userId, entryId);
      const detail = queryClient.getQueryData<DaybookEntryDetail>(detailKey);
      if (detail !== undefined) {
        if (detail.contentRevision === contentRevision) {
          queryClient.setQueryData<DaybookEntryDetail>(detailKey, (current) =>
            current ? detailAfterView(current, contentRevision) : current
          );
        } else {
          // The cached content is not the content the database recorded: read it again.
          await queryClient.invalidateQueries({ queryKey: detailKey });
        }
      }
      await invalidateWrite(queryClient, "daybookView", userId);
    },
  });
}
