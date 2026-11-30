import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createProcessing } from "@/fetchers/processing";
import type { ProcessingCreateInput } from "@/lib/validations/processing-input";
import { invalidateWrite } from "@/queries/invalidation";

export function useCreateProcessing(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProcessingCreateInput) => createProcessing(userId, input),
    onSuccess: () => invalidateWrite(queryClient, "processing", userId),
  });
}
