import type { DaybookFeedFilters, DaybookHistoryParams } from "@/types/daybook";

/**
 * Each read has its own subtree so the invalidation map (`queries/invalidation.ts`) refreshes the
 * open day book reads a write can change. Every filter and page size is part of its key.
 */
export const daybookKeys = {
  all: ["daybook"] as const,
  /** The administrator's attention counts. */
  attentionCounts: (userId: string) => [...daybookKeys.all, "attention-counts", userId] as const,
  /** One entry's sheet. */
  detail: (userId: string, entryId: string) => [...daybookKeys.details(userId), entryId] as const,
  /** Every open entry sheet. */
  details: (userId: string) => [...daybookKeys.all, "detail", userId] as const,
  /** Every open pending feed, whatever its page size or filters. */
  feed: (userId: string) => [...daybookKeys.all, "feed", userId] as const,
  /** The pending feed's pages at one page size and one set of filters. */
  feedPages: (userId: string, limit: number, filters: DaybookFeedFilters) =>
    [...daybookKeys.feed(userId), "pages", limit, filters] as const,
  /** The feed and History filter choices. */
  filterOptions: (userId: string) => [...daybookKeys.all, "filter-options", userId] as const,
  formContext: (userId: string) => [...daybookKeys.all, "form-context", userId] as const,
  /** Every open History feed, whatever its page size or filters. */
  history: (userId: string) => [...daybookKeys.all, "history", userId] as const,
  /** The History feed's pages at one page size and one set of filters (the page is not part of it). */
  historyFeed: (userId: string, params: Omit<DaybookHistoryParams, "page">) =>
    [...daybookKeys.history(userId), "feed", params] as const,
  /** The done-entry total with no filter, which decides whether Clear history is enabled. */
  historyTotal: (userId: string) => [...daybookKeys.all, "history-total", userId] as const,
};
