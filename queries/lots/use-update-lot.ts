import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateLot } from "@/fetchers/lots";
import type { LotUpdateInput } from "@/lib/validations/lot-input";
import { invalidateWrite } from "@/queries/invalidation";

interface UpdateLotInput {
  input: LotUpdateInput;
  lotId: string;
}

export function useUpdateLot(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ lotId, input }: UpdateLotInput) => updateLot(userId, lotId, input),
    onSuccess: () => invalidateWrite(queryClient, "lot", userId),
  });
}
