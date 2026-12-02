import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteDressing } from "@/fetchers/dressing";
import { dressingKeys } from "@/queries/dressing/keys";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteDressingInput {
  dressingId: string;
  /** The entry's `DRS-n` reference, which keys its open details sheet. */
  reference: string;
  version: number;
}

export function useDeleteDressing(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ dressingId, version }: DeleteDressingInput) =>
      deleteDressing(userId, dressingId, version),
    // A refusal can mean the row was stale, so the reads refresh on failure too.
    onSettled: (_data, _error, { reference }) =>
      invalidateWrite(queryClient, "dressing", userId, dressingKeys.detail(userId, reference)),
  });
}
