import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateReceipt } from "@/fetchers/receipts";
import type { ReceiptUpdateInput } from "@/lib/validations/receipt-input";
import { invalidateWrite } from "@/queries/invalidation";

interface UpdateReceiptInput {
  input: ReceiptUpdateInput;
  receiptId: string;
}

export function useUpdateReceipt(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ receiptId, input }: UpdateReceiptInput) =>
      updateReceipt(userId, receiptId, input),
    onSuccess: () => invalidateWrite(queryClient, "receipt", userId),
  });
}
