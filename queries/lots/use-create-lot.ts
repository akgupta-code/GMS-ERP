import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createLot } from "@/fetchers/lots";
import type { LotCreateInput } from "@/lib/validations/lot-input";
import { invalidateWrite } from "@/queries/invalidation";

export function useCreateLot(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LotCreateInput) => createLot(userId, input),
    onSuccess: () => invalidateWrite(queryClient, "lot", userId),
  });
}
