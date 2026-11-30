import { useQuery } from "@tanstack/react-query";
import { fetchPurchaseFormContext } from "@/fetchers/purchases";
import { purchaseFormKeys } from "@/queries/purchases/keys";

/** The new-purchase form's next `PUR-n` and per-quarry block serials, fetched when it opens. */
export function usePurchaseFormContext(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchPurchaseFormContext(userId, signal),
    queryKey: purchaseFormKeys.current(userId),
  });
}
