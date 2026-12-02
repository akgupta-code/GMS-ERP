/**
 * Trace reads hang off their own domain so a factory write can refresh every open trace without
 * touching the list it was opened from.
 */
export const traceKeys = {
  all: ["trace"] as const,
  /** The block picker's pages, one entry per search; the paged search appends the page size. */
  blockOption: (userId: string, search: string) =>
    [...traceKeys.blockOptions(userId), search] as const,
  /** Every block picker of one user. */
  blockOptions: (userId: string) => [...traceKeys.all, "block-options", userId] as const,
  /** The lot picker's pages, one entry per search; the paged search appends the page size. */
  lotOption: (userId: string, search: string) => [...traceKeys.lotOptions(userId), search] as const,
  /** Every lot picker of one user. */
  lotOptions: (userId: string) => [...traceKeys.all, "lot-options", userId] as const,
  /** Every open quarry flow. */
  quarries: (userId: string) => [...traceKeys.all, "quarry", userId] as const,
  /** One quarry flow for a quarry/period. */
  quarry: (
    userId: string,
    params: { from: string | null; quarry: string | null; to: string | null }
  ) => [...traceKeys.quarries(userId), params] as const,
  /** One record's graph, for every trace kind. */
  record: (userId: string, kind: string, code: string) =>
    [...traceKeys.records(userId), kind, code] as const,
  /** Every open record trace of one user, whatever its kind. */
  records: (userId: string) => [...traceKeys.all, "records", userId] as const,
};
