import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createReceipt } from "@/fetchers/receipts";
import type { ReceiptCreateInput } from "@/lib/validations/receipt-input";
import { invalidateWrite } from "@/queries/invalidation";

export function useCreateReceipt(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ReceiptCreateInput) => createReceipt(userId, input),
    onSuccess: () => invalidateWrite(queryClient, "receipt", userId),
  });
}
