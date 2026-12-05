import { useQuery } from "@tanstack/react-query";
import { fetchSaleCostNotes } from "@/fetchers/master-rates";
import { masterRateKeys } from "@/queries/master-rates/keys";
import type { SaleCostNote } from "@/types/master-rate";

/**
 * A sale's cost at sale and now, per dispatched slab. The read is administrator-only, so pass
 * `enabled` as false for anyone else; a member's request is refused.
 */
export function useSaleCostNotes(userId: string, saleId: string, enabled: boolean) {
  return useQuery<SaleCostNote[]>({
    enabled: enabled && saleId !== "",
    queryFn: ({ signal }) => fetchSaleCostNotes(userId, saleId, signal),
    queryKey: masterRateKeys.saleCost(userId, saleId),
  });
}
