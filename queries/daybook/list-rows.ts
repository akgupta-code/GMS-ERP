import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { daybookKeys } from "@/queries/daybook/keys";
import type {
  DaybookEntry,
  DaybookEntryDetail,
  DaybookFeedCursor,
  DaybookFeedPage,
  DaybookHistoryPage,
} from "@/types/daybook";

/**
 * Brings the cached feed and History rows of one entry in line with a detail read that is newer than
 * them: the content, the photo links, the version and the edit time. Matched by id in every cached page.
 */
export function patchDaybookRowsFromDetail(
  queryClient: QueryClient,
  userId: string,
  detail: DaybookEntryDetail
): void {
  const fresh = <T extends DaybookEntry>(row: T): T => ({
    ...row,
    accountingNote: detail.accountingNote,
    changedSinceView: detail.changedSinceView,
    contentRevision: detail.contentRevision,
    description: detail.description,
    editedAt: detail.editedAt,
    particulars: detail.particulars,
    photos: detail.photos,
    typeKey: detail.typeKey,
    typeLabel: detail.typeLabel,
    version: detail.version,
  });
  const matches = (row: DaybookEntry) => row.id === detail.id;
  for (const query of queryClient.getQueryCache().findAll({ queryKey: daybookKeys.feed(userId) })) {
    queryClient.setQueryData<InfiniteData<DaybookFeedPage, DaybookFeedCursor | undefined>>(
      query.queryKey,
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            rows: page.rows.map((row) => (matches(row) ? fresh(row) : row)),
          })),
        }
    );
  }
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: daybookKeys.history(userId) })) {
    queryClient.setQueryData<InfiniteData<DaybookHistoryPage, number>>(
      query.queryKey,
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            rows: page.rows.map((row) => (matches(row) ? fresh(row) : row)),
          })),
        }
    );
  }
}
