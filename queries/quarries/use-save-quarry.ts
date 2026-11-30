import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createQuarry, updateQuarry } from "@/fetchers/quarries";
import { invalidateWrite } from "@/queries/invalidation";
import type { QuarryInput } from "@/types/quarry";

interface SaveQuarryInput {
  id: string | null;
  values: QuarryInput;
}

export function useSaveQuarry(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: SaveQuarryInput) =>
      id ? updateQuarry(userId, id, values) : createQuarry(userId, values),
    onSuccess: () => invalidateWrite(queryClient, "quarry", userId),
  });
}
