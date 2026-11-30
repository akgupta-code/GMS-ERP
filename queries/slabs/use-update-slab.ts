import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateSlab } from "@/fetchers/slabs";
import type { SlabUpdateInput } from "@/lib/validations/sawing-input";
import { invalidateWrite } from "@/queries/invalidation";

interface UpdateSlabInput {
  input: SlabUpdateInput;
  slabId: string;
}

export function useUpdateSlab(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ slabId, input }: UpdateSlabInput) => updateSlab(userId, slabId, input),
    onSuccess: () => invalidateWrite(queryClient, "slab", userId),
  });
}
