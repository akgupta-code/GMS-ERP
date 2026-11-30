import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateDressing } from "@/fetchers/dressing";
import type { DressingUpdateInput } from "@/lib/validations/dressing-input";
import { invalidateWrite } from "@/queries/invalidation";

interface UpdateDressingInput {
  dressingId: string;
  input: DressingUpdateInput;
}

export function useUpdateDressing(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ dressingId, input }: UpdateDressingInput) =>
      updateDressing(userId, dressingId, input),
    onSuccess: () => invalidateWrite(queryClient, "dressing", userId),
  });
}
