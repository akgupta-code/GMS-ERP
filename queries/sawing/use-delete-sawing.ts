import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteSawing } from "@/fetchers/sawing";
import { invalidateWrite } from "@/queries/invalidation";
import { sawingKeys } from "@/queries/sawing/keys";

interface DeleteSawingInput {
  /** The job's `SAW-n` reference, which keys its open details sheet. */
  reference: string;
  sawingId: string;
  version: number;
}

export function useDeleteSawing(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sawingId, version }: DeleteSawingInput) =>
      deleteSawing(userId, sawingId, version),
    // A refusal can mean the row was stale, so the reads refresh on failure too.
    onSettled: (_data, _error, { reference }) =>
      invalidateWrite(queryClient, "sawing", userId, sawingKeys.detail(userId, reference)),
  });
}
