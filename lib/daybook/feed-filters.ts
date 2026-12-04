import type { DaybookFeedFilters } from "@/types/daybook";

/** The feed with no search, type, author, day or review filter. */
export const EMPTY_DAYBOOK_FEED_FILTERS: DaybookFeedFilters = {
  attention: null,
  authorId: null,
  onOrBefore: null,
  search: "",
  typeKey: null,
};

/** The filters the feed's Filters panel holds: all but the search, which the search box commits. */
export type DaybookFeedPanelFilters = Omit<DaybookFeedFilters, "search">;

/** The Filters panel with no choice set. */
export const EMPTY_DAYBOOK_FEED_PANEL_FILTERS: DaybookFeedPanelFilters = {
  attention: null,
  authorId: null,
  onOrBefore: null,
  typeKey: null,
};

/** Whether any filter narrows the feed, the search text included. */
export function hasDaybookFeedFilters(filters: DaybookFeedFilters): boolean {
  return (
    filters.search.trim() !== "" ||
    filters.typeKey !== null ||
    filters.authorId !== null ||
    filters.onOrBefore !== null ||
    filters.attention !== null
  );
}

/** How many of the Filters panel's choices are set (the search text is typed in the field). */
export function countDaybookSheetFilters(filters: DaybookFeedPanelFilters): number {
  return [filters.typeKey, filters.authorId, filters.onOrBefore, filters.attention].filter(
    (value) => value !== null
  ).length;
}
