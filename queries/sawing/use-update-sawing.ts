import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateSawing } from "@/fetchers/sawing";
import type { SawingUpdateInput } from "@/lib/validations/sawing-input";
import { invalidateWrite } from "@/queries/invalidation";

interface UpdateSawingInput {
  input: SawingUpdateInput;
  sawingId: string;
}

export function useUpdateSawing(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sawingId, input }: UpdateSawingInput) => updateSawing(userId, sawingId, input),
    onSuccess: () => invalidateWrite(queryClient, "sawing", userId),
  });
}
