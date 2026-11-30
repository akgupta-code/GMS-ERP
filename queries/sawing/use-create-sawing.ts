import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createSawing } from "@/fetchers/sawing";
import type { SawingCreateInput } from "@/lib/validations/sawing-input";
import { invalidateWrite } from "@/queries/invalidation";

export function useCreateSawing(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SawingCreateInput) => createSawing(userId, input),
    onSuccess: () => invalidateWrite(queryClient, "sawing", userId),
  });
}
