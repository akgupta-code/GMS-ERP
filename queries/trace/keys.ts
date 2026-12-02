/**
 * Trace reads hang off their own domain so a factory write can refresh every open trace without
 * touching the list it was opened from.
 */
export const traceKeys = {
  all: ["trace"] as const,
  /** One block's graph. */
  block: (userId: string, blockCode: string) => [...traceKeys.blocks(userId), blockCode] as const,
  /** The block picker's pages, one entry per search; the paged search appends the page size. */
  blockOption: (userId: string, search: string) =>
    [...traceKeys.blockOptions(userId), search] as const,
  /** Every block picker of one user. */
  blockOptions: (userId: string) => [...traceKeys.all, "block-options", userId] as const,
  /** Every open block trace. */
  blocks: (userId: string) => [...traceKeys.all, "blocks", userId] as const,
  /** One lot's graph. */
  lot: (userId: string, lotCode: string) => [...traceKeys.lots(userId), lotCode] as const,
  /** The lot picker's pages, one entry per search; the paged search appends the page size. */
  lotOption: (userId: string, search: string) => [...traceKeys.lotOptions(userId), search] as const,
  /** Every lot picker of one user. */
  lotOptions: (userId: string) => [...traceKeys.all, "lot-options", userId] as const,
  /** Every open lot trace. */
  lots: (userId: string) => [...traceKeys.all, "lots", userId] as const,
  /** Every open quarry flow. */
  quarries: (userId: string) => [...traceKeys.all, "quarry", userId] as const,
  /** One quarry flow for a quarry/period. */
  quarry: (
    userId: string,
    params: { from: string | null; quarry: string | null; to: string | null }
  ) => [...traceKeys.quarries(userId), params] as const,
};
