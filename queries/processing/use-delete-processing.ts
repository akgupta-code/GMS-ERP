import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteProcessing } from "@/fetchers/processing";
import { invalidateWrite } from "@/queries/invalidation";
import { processingKeys } from "@/queries/processing/keys";

interface DeleteProcessingInput {
  processingId: string;
  /** The entry's `PRC-n` reference, which keys its open details sheet. */
  reference: string;
  version: number;
}

export function useDeleteProcessing(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ processingId, version }: DeleteProcessingInput) =>
      deleteProcessing(userId, processingId, version),
    // A refusal can mean the row was stale, so the reads refresh on failure too.
    onSettled: (_data, _error, { reference }) =>
      invalidateWrite(queryClient, "processing", userId, processingKeys.detail(userId, reference)),
  });
}
