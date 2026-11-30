import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updatePurchaseBlock } from "@/fetchers/purchases";
import type { PurchaseBlockUpdateInput } from "@/lib/validations/purchase-input";
import { invalidateWrite } from "@/queries/invalidation";

interface UpdatePurchaseInput {
  input: PurchaseBlockUpdateInput;
  purchaseId: string;
}

export function useUpdatePurchase(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ purchaseId, input }: UpdatePurchaseInput) =>
      updatePurchaseBlock(userId, purchaseId, input),
    onSuccess: () => invalidateWrite(queryClient, "purchase", userId),
  });
}
