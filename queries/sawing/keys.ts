import type { SawingTableParams } from "@/types/sawing";

/**
 * Each read has its own subtree so the invalidation map (`queries/invalidation.ts`) can refresh
 * exactly the open reads a write can change. Only the paged table sits under the list: it is the
 * same rows, one page at a time.
 */
export const sawingKeys = {
  all: ["sawing"] as const,
  /** One search's picker pages for one page size; the paged search appends the page size. */
  candidates: (userId: string, search: string) =>
    [...sawingKeys.picker(userId), "candidates", search] as const,
  detail: (userId: string, reference: string) =>
    [...sawingKeys.details(userId), reference] as const,
  /** Every open job sheet. */
  details: (userId: string) => [...sawingKeys.all, "detail", userId] as const,
  filterOptions: (userId: string) => [...sawingKeys.all, "filter-options", userId] as const,
  formContext: (userId: string, reference: string | null) =>
    [...sawingKeys.formContexts(userId), reference] as const,
  /** Every open form's candidates and source rows. */
  formContexts: (userId: string) => [...sawingKeys.all, "form-context", userId] as const,
  list: (userId: string) => [...sawingKeys.all, "list", userId] as const,
  /**
   * The form's "Dressed piece code" picker: its pages and one picked piece's rows. Its own
   * subtree, because only the writes that move a piece's sawn state change it.
   */
  picker: (userId: string) => [...sawingKeys.all, "picker", userId] as const,
  /** One picked piece's own rows. */
  source: (userId: string, code: string) => [...sawingKeys.picker(userId), "source", code] as const,
  table: (userId: string, params: SawingTableParams) =>
    [...sawingKeys.list(userId), "table", params] as const,
};
