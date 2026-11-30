import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createCarrier, updateCarrier } from "@/fetchers/carriers";
import { invalidateWrite } from "@/queries/invalidation";
import type { CarrierInput } from "@/types/carrier";

interface SaveCarrierInput {
  id: string | null;
  values: CarrierInput;
}

export function useSaveCarrier(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: SaveCarrierInput) =>
      id ? updateCarrier(userId, id, values) : createCarrier(userId, values),
    onSuccess: () => invalidateWrite(queryClient, "carrier", userId),
  });
}
