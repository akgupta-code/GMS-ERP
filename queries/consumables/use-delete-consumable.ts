import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteConsumable } from "@/fetchers/consumables";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteConsumableInput {
  id: string;
  version: number;
}

export function useDeleteConsumable(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: DeleteConsumableInput) => deleteConsumable(userId, id, version),
    onSuccess: () => invalidateWrite(queryClient, "consumable", userId),
  });
}
