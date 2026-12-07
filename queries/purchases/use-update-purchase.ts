import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updatePurchase } from "@/fetchers/purchases";
import type { PurchaseUpdateInput } from "@/lib/validations/purchase-input";
import { invalidateWrite } from "@/queries/invalidation";

interface UpdatePurchaseInput {
  input: PurchaseUpdateInput;
  purchaseId: string;
}

export function useUpdatePurchase(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ purchaseId, input }: UpdatePurchaseInput) =>
      updatePurchase(userId, purchaseId, input),
    onSuccess: () => invalidateWrite(queryClient, "purchase", userId),
  });
}
