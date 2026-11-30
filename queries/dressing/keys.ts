import type { DressingTableParams } from "@/types/dressing";

/**
 * Each read has its own subtree so the invalidation map (`queries/invalidation.ts`) can refresh
 * exactly the open reads a write can change. Only the paged table sits under the list: it is the
 * same rows, one page at a time.
 */
export const dressingKeys = {
  all: ["dressing"] as const,
  /** One picked source's own rows. */
  candidateDetail: (userId: string, code: string) =>
    [...dressingKeys.picker(userId), "candidate-detail", code] as const,
  /** One search's picker pages for one page size; the paged search appends the page size. */
  candidates: (userId: string, search: string) =>
    [...dressingKeys.picker(userId), "candidates", search] as const,
  detail: (userId: string, reference: string) =>
    [...dressingKeys.details(userId), reference] as const,
  /** Every open entry sheet; a write that moves a row refreshes the ones on screen. */
  details: (userId: string) => [...dressingKeys.all, "detail", userId] as const,
  filterOptions: (userId: string) => [...dressingKeys.all, "filter-options", userId] as const,
  formContext: (userId: string, reference: string | null) =>
    [...dressingKeys.formContexts(userId), reference] as const,
  /** Every open form's candidates and source rows. */
  formContexts: (userId: string) => [...dressingKeys.all, "form-context", userId] as const,
  list: (userId: string) => [...dressingKeys.all, "list", userId] as const,
  /**
   * The form's "Block / dressed piece" picker: its pages and one picked source's rows. Its own
   * subtree, because only the writes that move a block's or piece's dressing state change it.
   */
  picker: (userId: string) => [...dressingKeys.all, "picker", userId] as const,
  table: (userId: string, params: DressingTableParams) =>
    [...dressingKeys.list(userId), "table", params] as const,
};
