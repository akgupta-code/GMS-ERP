import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createConsumable, updateConsumable } from "@/fetchers/consumables";
import { invalidateWrite } from "@/queries/invalidation";
import type { ConsumableInput } from "@/types/consumable";

interface SaveConsumableInput {
  id: string | null;
  values: ConsumableInput;
}

export function useSaveConsumable(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: SaveConsumableInput) =>
      id ? updateConsumable(userId, id, values) : createConsumable(userId, values),
    onSuccess: () => invalidateWrite(queryClient, "consumable", userId),
  });
}
