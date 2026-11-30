import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteDressingMachine } from "@/fetchers/dressing-machines";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteDressingMachineInput {
  id: string;
  version: number;
}

export function useDeleteDressingMachine(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: DeleteDressingMachineInput) =>
      deleteDressingMachine(userId, id, version),
    onSuccess: () => invalidateWrite(queryClient, "dressingMachine", userId),
  });
}
