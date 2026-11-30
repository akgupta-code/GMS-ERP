import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteProcessingLine } from "@/fetchers/processing-lines";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteProcessingLineInput {
  id: string;
  version: number;
}

export function useDeleteProcessingLine(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: DeleteProcessingLineInput) =>
      deleteProcessingLine(userId, id, version),
    onSuccess: () => invalidateWrite(queryClient, "processingLine", userId),
  });
}
