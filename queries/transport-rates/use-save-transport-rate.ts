import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createTransportRate, updateTransportRate } from "@/fetchers/transport-rates";
import { invalidateWrite } from "@/queries/invalidation";
import type { TransportRateInput } from "@/types/transport-rate";

interface SaveTransportRateInput {
  id: string | null;
  values: TransportRateInput;
}

export function useSaveTransportRate(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: SaveTransportRateInput) =>
      id ? updateTransportRate(userId, id, values) : createTransportRate(userId, values),
    onSuccess: () => invalidateWrite(queryClient, "transportRate", userId),
  });
}
