import { useMutation, useQueryClient } from "@tanstack/react-query";
import { transferLotSlabs } from "@/fetchers/lots";
import type { LotSlabsTransferInput } from "@/lib/validations/lot-input";
import { invalidateWrite } from "@/queries/invalidation";

interface TransferLotSlabsInput {
  input: LotSlabsTransferInput;
  /** Source lot; the destination travels in the input. */
  lotId: string;
}

export function useTransferLotSlabs(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ lotId, input }: TransferLotSlabsInput) => transferLotSlabs(userId, lotId, input),
    onSuccess: () => invalidateWrite(queryClient, "lotSlabs", userId),
  });
}
