import { useQuery } from "@tanstack/react-query";
import { fetchBlockPurchaseDetail } from "@/fetchers/purchases";
import { blockPurchaseKeys } from "@/queries/purchases/keys";

/** The block purchase details sheet's figures for one block code; idle when no code is known. */
export function useBlockPurchaseDetail(userId: string, blockCode: string | undefined) {
  return useQuery({
    enabled: blockCode !== undefined,
    queryFn: ({ signal }) => fetchBlockPurchaseDetail(userId, blockCode ?? "", signal),
    queryKey: blockPurchaseKeys.detail(userId, blockCode ?? ""),
  });
}
