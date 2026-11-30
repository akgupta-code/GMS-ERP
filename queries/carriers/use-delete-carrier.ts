import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteCarrier } from "@/fetchers/carriers";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteCarrierInput {
  id: string;
  version: number;
}

export function useDeleteCarrier(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: DeleteCarrierInput) => deleteCarrier(userId, id, version),
    onSuccess: () => invalidateWrite(queryClient, "carrier", userId),
  });
}
