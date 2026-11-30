import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createPurchase } from "@/fetchers/purchases";
import type { PurchaseCreateInput } from "@/lib/validations/purchase-input";
import { invalidateWrite } from "@/queries/invalidation";

export function useCreatePurchase(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PurchaseCreateInput) => createPurchase(userId, input),
    onSuccess: () => invalidateWrite(queryClient, "purchase", userId),
  });
}
