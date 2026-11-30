import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createProcessingLine, updateProcessingLine } from "@/fetchers/processing-lines";
import { invalidateWrite } from "@/queries/invalidation";
import type { ProcessingLineInput } from "@/types/processing-line";

interface SaveProcessingLineInput {
  id: string | null;
  values: ProcessingLineInput;
}

export function useSaveProcessingLine(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: SaveProcessingLineInput) =>
      id ? updateProcessingLine(userId, id, values) : createProcessingLine(userId, values),
    onSuccess: () => invalidateWrite(queryClient, "processingLine", userId),
  });
}
