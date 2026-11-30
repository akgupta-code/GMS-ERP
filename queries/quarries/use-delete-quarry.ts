import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteQuarry } from "@/fetchers/quarries";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteQuarryInput {
  id: string;
  version: number;
}

export function useDeleteQuarry(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: DeleteQuarryInput) => deleteQuarry(userId, id, version),
    onSuccess: () => invalidateWrite(queryClient, "quarry", userId),
  });
}
