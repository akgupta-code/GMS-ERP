import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createDressingMachine, updateDressingMachine } from "@/fetchers/dressing-machines";
import { invalidateWrite } from "@/queries/invalidation";
import type { DressingMachineInput } from "@/types/dressing-machine";

interface SaveDressingMachineInput {
  id: string | null;
  values: DressingMachineInput;
}

export function useSaveDressingMachine(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: SaveDressingMachineInput) =>
      id ? updateDressingMachine(userId, id, values) : createDressingMachine(userId, values),
    onSuccess: () => invalidateWrite(queryClient, "dressingMachine", userId),
  });
}
