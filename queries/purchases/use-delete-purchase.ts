import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deletePurchase } from "@/fetchers/purchases";
import { invalidateWrite } from "@/queries/invalidation";
import { blockPurchaseKeys } from "@/queries/purchases/keys";

interface DeletePurchaseInput {
  purchaseId: string;
  /** The block code the purchase's details sheet is keyed by. */
  reference: string;
  version: number;
}

export function useDeletePurchase(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ purchaseId, version }: DeletePurchaseInput) =>
      deletePurchase(userId, purchaseId, version),
    // A refusal can mean the row was stale, so the reads refresh on failure too.
    onSettled: (_data, _error, { reference }) =>
      invalidateWrite(queryClient, "purchase", userId, blockPurchaseKeys.detail(userId, reference)),
  });
}
