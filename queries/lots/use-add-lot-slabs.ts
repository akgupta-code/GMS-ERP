import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addLotSlabs } from "@/fetchers/lots";
import type { LotSlabsAddInput } from "@/lib/validations/lot-input";
import { invalidateWrite } from "@/queries/invalidation";

interface AddLotSlabsInput {
  input: LotSlabsAddInput;
  lotId: string;
}

export function useAddLotSlabs(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ lotId, input }: AddLotSlabsInput) => addLotSlabs(userId, lotId, input),
    onSuccess: () => invalidateWrite(queryClient, "lotSlabs", userId),
  });
}
