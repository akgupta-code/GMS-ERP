/**
 * The ledger moves with lot admissions (every lot write), dispatches (every booking dispatch) and
 * the contractor's own rates and payments. Its own root: those writes name it through the
 * invalidation map, and no factory write refreshes it just because it hangs off the stage counts.
 */
export const contractorKeys = {
  all: ["contractors"] as const,
  ledger: (userId: string) => [...contractorKeys.all, "ledger", userId] as const,
  lists: (userId: string) => [...contractorKeys.all, "list", userId] as const,
};
