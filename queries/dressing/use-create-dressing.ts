import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createDressing } from "@/fetchers/dressing";
import type { DressingCreateInput } from "@/lib/validations/dressing-input";
import { invalidateWrite } from "@/queries/invalidation";

export function useCreateDressing(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DressingCreateInput) => createDressing(userId, input),
    onSuccess: () => invalidateWrite(queryClient, "dressing", userId),
  });
}
