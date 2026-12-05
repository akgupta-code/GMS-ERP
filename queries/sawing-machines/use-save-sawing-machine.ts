import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createSawingMachine, updateSawingMachine } from "@/fetchers/sawing-machines";
import { invalidateWrite } from "@/queries/invalidation";
import type { MasterSavedRow } from "@/types/master-data";
import type { SawingMachineEditInput, SawingMachineInput } from "@/types/sawing-machine";

/** A new machine carries its rate; an edit carries the name and identity only. */
type SaveSawingMachineInput =
  | { id: null; values: SawingMachineInput }
  | { id: string; values: SawingMachineEditInput };

/** A create returns its id; an edit returns the id and the version the row moved to. */
export function useSaveSawingMachine(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveSawingMachineInput): Promise<MasterSavedRow> =>
      input.id === null
        ? createSawingMachine(userId, input.values).then((id) => ({ id, version: null }))
        : updateSawingMachine(userId, input.id, input.values),
    onSuccess: () => invalidateWrite(queryClient, "sawingMachine", userId),
  });
}
