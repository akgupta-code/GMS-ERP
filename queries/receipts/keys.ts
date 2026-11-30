import type { ReceiptTableParams } from "@/types/receipt";

/**
 * Each read has its own subtree so the invalidation map (`queries/invalidation.ts`) can refresh
 * exactly the open reads a write can change. Only the paged table sits under the list.
 */
export const receiptKeys = {
  all: ["receipts"] as const,
  detail: (userId: string, receiptCode: string) =>
    [...receiptKeys.details(userId), receiptCode] as const,
  /** Every open receipt sheet. */
  details: (userId: string) => [...receiptKeys.all, "detail", userId] as const,
  filterOptions: (userId: string) => [...receiptKeys.all, "filter-options", userId] as const,
  list: (userId: string) => [...receiptKeys.all, "list", userId] as const,
  table: (userId: string) => [...receiptKeys.list(userId), "table"] as const,
  tablePage: (userId: string, params: ReceiptTableParams) =>
    [...receiptKeys.table(userId), params] as const,
};

/**
 * The receiving form's context: the receipt's own selected blocks and their derived statuses, the
 * next `RCV-n`, and — when the form edits a receipt — that receipt's own lines, so the editor
 * rebuilds its draft and addresses its uuid and version. The unreceived blocks of the chosen
 * quarry are the block picker's own paged read (`receivingFormKeys.blockCandidates`).
 */
export const receivingFormKeys = {
  /** One quarry's block picker page for one search; the paged search appends the page size. */
  blockCandidate: (userId: string, quarry: string, search: string) =>
    [...receivingFormKeys.blockCandidates(userId, quarry), search] as const,
  /** One quarry's block picker pages. */
  blockCandidates: (userId: string, quarry: string) =>
    [...receivingFormKeys.picker(userId), "blocks", quarry] as const,
  contexts: (userId: string) => [...receiptKeys.all, "form-context", userId] as const,
  /**
   * The form's block picker: every quarry's pages. Its own subtree, because only the writes that
   * unreceive a block or change its quarry can change it.
   */
  picker: (userId: string) => [...receiptKeys.all, "picker", userId] as const,
  read: (userId: string, selected: readonly string[], receiptCode: string | null) =>
    [...receivingFormKeys.contexts(userId), selected, receiptCode] as const,
};
