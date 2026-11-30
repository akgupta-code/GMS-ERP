import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateProcessing } from "@/fetchers/processing";
import type { ProcessingUpdateInput } from "@/lib/validations/processing-input";
import { invalidateWrite } from "@/queries/invalidation";

interface UpdateProcessingInput {
  input: ProcessingUpdateInput;
  processingId: string;
}

export function useUpdateProcessing(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ processingId, input }: UpdateProcessingInput) =>
      updateProcessing(userId, processingId, input),
    onSuccess: () => invalidateWrite(queryClient, "processing", userId),
  });
}
