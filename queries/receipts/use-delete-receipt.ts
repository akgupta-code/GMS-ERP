import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteReceipt } from "@/fetchers/receipts";
import { invalidateWrite } from "@/queries/invalidation";
import { receiptKeys } from "@/queries/receipts/keys";

interface DeleteReceiptInput {
  receiptId: string;
  /** The receipt's `RCV-n` reference, which keys its open details sheet. */
  reference: string;
  version: number;
}

export function useDeleteReceipt(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ receiptId, version }: DeleteReceiptInput) =>
      deleteReceipt(userId, receiptId, version),
    // A refusal can mean the row was stale, so the reads refresh on failure too.
    onSettled: (_data, _error, { reference }) =>
      invalidateWrite(queryClient, "receipt", userId, receiptKeys.detail(userId, reference)),
  });
}
