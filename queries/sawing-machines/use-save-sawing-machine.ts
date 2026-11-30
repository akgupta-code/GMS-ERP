import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createSawingMachine, updateSawingMachine } from "@/fetchers/sawing-machines";
import { invalidateWrite } from "@/queries/invalidation";
import type { SawingMachineInput } from "@/types/sawing-machine";

interface SaveSawingMachineInput {
  id: string | null;
  values: SawingMachineInput;
}

export function useSaveSawingMachine(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: SaveSawingMachineInput) =>
      id ? updateSawingMachine(userId, id, values) : createSawingMachine(userId, values),
    onSuccess: () => invalidateWrite(queryClient, "sawingMachine", userId),
  });
}
