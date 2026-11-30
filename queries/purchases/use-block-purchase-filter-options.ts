import { useQuery } from "@tanstack/react-query";
import { fetchBlockPurchaseFilterOptions } from "@/fetchers/purchases";
import { blockPurchaseKeys } from "@/queries/purchases/keys";

/** The quarries, colours and pricing methods the purchase table filters by, as one read. */
export function useBlockPurchaseFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchBlockPurchaseFilterOptions(userId, signal),
    queryKey: blockPurchaseKeys.filterOptions(userId),
  });
}
