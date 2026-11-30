import { useQuery } from "@tanstack/react-query";
import { fetchSaleFilterOptions } from "@/fetchers/sales";
import { salesKeys } from "@/queries/sales/keys";

/** The colours, quarries and buyers the sales register filters by, as one read. */
export function useSaleFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchSaleFilterOptions(userId, signal),
    queryKey: salesKeys.filterOptions(userId),
  });
}
