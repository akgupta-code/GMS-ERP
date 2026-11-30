import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteTransportRate } from "@/fetchers/transport-rates";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteTransportRateInput {
  id: string;
  version: number;
}

export function useDeleteTransportRate(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: DeleteTransportRateInput) =>
      deleteTransportRate(userId, id, version),
    onSuccess: () => invalidateWrite(queryClient, "transportRate", userId),
  });
}
