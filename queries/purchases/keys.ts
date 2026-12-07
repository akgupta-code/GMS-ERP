import type { BlockPurchaseTableParams } from "@/types/block-purchases";

/** The purchase module's own reads. Nothing here nests under the stage counts. */
export const purchaseKeys = {
  all: ["purchases"] as const,
};

/**
 * The new-purchase form's context: the next `PUR-n` and the per-quarry block serials. Only a
 * purchase write moves them.
 */
export const purchaseFormKeys = {
  current: (userId: string) => [...purchaseKeys.all, "form-context", userId] as const,
};

/**
 * The block purchase edit form's context: the block's own purchase row, the receipt line that
 * measured it and its derived status. Receipt, dressing and sawing writes move the status.
 */
export const blockFormKeys = {
  block: (userId: string, blockCode: string) =>
    [...blockFormKeys.contexts(userId), blockCode] as const,
  contexts: (userId: string) => [...purchaseKeys.all, "block-form-context", userId] as const,
};

/**
 * The purchase edit form's read: one purchase with every block and its prices. A purchase write
 * moves it.
 */
export const purchaseEditKeys = {
  /** The read made from a block code, before the purchase id is known. Seeds `purchase` once it lands. */
  block: (userId: string, blockCode: string) =>
    [...purchaseEditKeys.contexts(userId), "block", blockCode] as const,
  contexts: (userId: string) => [...purchaseKeys.all, "purchase-edit", userId] as const,
  purchase: (userId: string, purchaseId: string) =>
    [...purchaseEditKeys.contexts(userId), purchaseId] as const,
};

/**
 * The block purchase table reads block statuses, which receipt, dressing, sawing and lot writes
 * can change. Its own root, named by the invalidation map rather than reached through the stage
 * counts.
 */
export const blockPurchaseKeys = {
  all: ["block-purchases"] as const,
  detail: (userId: string, blockCode: string) =>
    [...blockPurchaseKeys.details(userId), blockCode] as const,
  /** Every open block purchase sheet. */
  details: (userId: string) => [...blockPurchaseKeys.all, "detail", userId] as const,
  filterOptions: (userId: string) => [...blockPurchaseKeys.all, "filter-options", userId] as const,
  list: (userId: string) => [...blockPurchaseKeys.all, "list", userId] as const,
  table: (userId: string, params: BlockPurchaseTableParams) =>
    [...blockPurchaseKeys.list(userId), "table", params] as const,
};
