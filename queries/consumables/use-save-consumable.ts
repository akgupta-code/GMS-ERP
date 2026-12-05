import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createConsumable, updateConsumable } from "@/fetchers/consumables";
import { invalidateWrite } from "@/queries/invalidation";
import type { ConsumableEditInput, ConsumableInput } from "@/types/consumable";
import type { MasterSavedRow } from "@/types/master-data";

/** A new consumable carries its rate; an edit carries the identity fields only. */
type SaveConsumableInput =
  | { id: null; values: ConsumableInput }
  | { id: string; values: ConsumableEditInput };

/** A create returns its id; an edit returns the id and the version the row moved to. */
export function useSaveConsumable(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveConsumableInput): Promise<MasterSavedRow> =>
      input.id === null
        ? createConsumable(userId, input.values).then((id) => ({ id, version: null }))
        : updateConsumable(userId, input.id, input.values),
    onSuccess: () => invalidateWrite(queryClient, "consumable", userId),
  });
}
