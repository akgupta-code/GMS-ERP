import { useQuery } from "@tanstack/react-query";
import { fetchInventoryOverview } from "@/fetchers/inventory-overview";
import { inventoryOverviewKeys } from "@/queries/inventory-overview/keys";

/** The `/lots` "To organise" cards and the administrator's unquoted lots for the active member. */
export function useInventoryOverview(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchInventoryOverview(userId, signal),
    queryKey: inventoryOverviewKeys.current(userId),
  });
}
