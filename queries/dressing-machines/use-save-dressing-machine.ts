import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createDressingMachine, updateDressingMachine } from "@/fetchers/dressing-machines";
import { invalidateWrite } from "@/queries/invalidation";
import type { DressingMachineEditInput, DressingMachineInput } from "@/types/dressing-machine";
import type { MasterSavedRow } from "@/types/master-data";

/** A new machine carries its rate; an edit carries the name and identity only. */
type SaveDressingMachineInput =
  | { id: null; values: DressingMachineInput }
  | { id: string; values: DressingMachineEditInput };

/** A create returns its id; an edit returns the id and the version the row moved to. */
export function useSaveDressingMachine(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveDressingMachineInput): Promise<MasterSavedRow> =>
      input.id === null
        ? createDressingMachine(userId, input.values).then((id) => ({ id, version: null }))
        : updateDressingMachine(userId, input.id, input.values),
    onSuccess: () => invalidateWrite(queryClient, "dressingMachine", userId),
  });
}
