import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteLot } from "@/fetchers/lots";
import { invalidateWrite } from "@/queries/invalidation";
import { lotsKeys } from "@/queries/lots/keys";

interface DeleteLotInput {
  lotId: string;
  /** The lot's `LOT-n` reference, which keys its open details sheet. */
  reference: string;
  version: number;
}

export function useDeleteLot(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ lotId, version }: DeleteLotInput) => deleteLot(userId, lotId, version),
    // A refusal can mean the row was stale, so the reads refresh on failure too.
    onSettled: (_data, _error, { reference }) =>
      invalidateWrite(queryClient, "lot", userId, lotsKeys.detail(userId, reference)),
  });
}
