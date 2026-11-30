import { useQuery } from "@tanstack/react-query";
import { fetchReceiptFilterOptions } from "@/fetchers/receipts";
import { receiptKeys } from "@/queries/receipts/keys";

/** The quarries, colours and carriers the receiving table filters by, as one read. */
export function useReceiptFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchReceiptFilterOptions(userId, signal),
    queryKey: receiptKeys.filterOptions(userId),
  });
}
