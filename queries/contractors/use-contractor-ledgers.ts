import { useQuery } from "@tanstack/react-query";
import { fetchContractorLedgers } from "@/fetchers/contractors";
import { contractorKeys } from "@/queries/contractors/keys";

/**
 * Every contractor's ledger in one read. The contractor page is the only reader, so the call is
 * disabled elsewhere; the invalidation map refreshes it for lot admissions, dispatches and the
 * contractor's own rates and payments.
 */
export function useContractorLedgers(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => fetchContractorLedgers(userId, signal),
    queryKey: contractorKeys.ledger(userId),
  });
}
