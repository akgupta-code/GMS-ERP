import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteSawingMachine } from "@/fetchers/sawing-machines";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteSawingMachineInput {
  id: string;
  version: number;
}

export function useDeleteSawingMachine(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: DeleteSawingMachineInput) =>
      deleteSawingMachine(userId, id, version),
    onSuccess: () => invalidateWrite(queryClient, "sawingMachine", userId),
  });
}
