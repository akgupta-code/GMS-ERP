import type { ProcessingTableParams } from "@/types/processing";

/**
 * Each read has its own subtree so the invalidation map (`queries/invalidation.ts`) can refresh
 * exactly the open reads a write can change. Only the paged table sits under the list.
 */
export const processingKeys = {
  all: ["processing"] as const,
  /** One stage's piece picker page for one search; the paged search appends the page size. */
  candidate: (userId: string, stage: string, search: string) =>
    [...processingKeys.candidates(userId, stage), search] as const,
  /** One stage's piece picker pages. */
  candidates: (userId: string, stage: string) =>
    [...processingKeys.picker(userId), "pieces", stage] as const,
  detail: (userId: string, processingCode: string) =>
    [...processingKeys.details(userId), processingCode] as const,
  /** Every open entry sheet. */
  details: (userId: string) => [...processingKeys.all, "detail", userId] as const,
  filterOptions: (userId: string) => [...processingKeys.all, "filter-options", userId] as const,
  form: (userId: string, processingCode: string | undefined) =>
    [...processingKeys.formContexts(userId), processingCode ?? "new"] as const,
  /** Every open form's next reference and source entry. */
  formContexts: (userId: string) => [...processingKeys.all, "form", userId] as const,
  list: (userId: string) => [...processingKeys.all, "list", userId] as const,
  /**
   * The form's piece picker: its pages and one chosen piece's slabs. Its own subtree, because
   * only the writes that move a slab's stage or status can change it.
   */
  picker: (userId: string) => [...processingKeys.all, "picker", userId] as const,
  /** One chosen piece's slabs, every status included. */
  pieceSlabs: (userId: string, piece: string) =>
    [...processingKeys.picker(userId), "piece-slabs", piece] as const,
  /** The slabs a block's waiting pieces hold for one stage, read to start a new log. */
  startSlabs: (userId: string, stage: string, block: string) =>
    [...processingKeys.picker(userId), "start-slabs", stage, block] as const,
  table: (userId: string, params: ProcessingTableParams) =>
    [...processingKeys.list(userId), "table", params] as const,
};
