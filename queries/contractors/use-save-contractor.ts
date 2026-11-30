import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createContractor, updateContractor } from "@/fetchers/contractors";
import { invalidateWrite } from "@/queries/invalidation";
import type { ContractorInput } from "@/types/contractor";

interface SaveContractorInput {
  id: string | null;
  values: ContractorInput;
}

export function useSaveContractor(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: SaveContractorInput) =>
      id ? updateContractor(userId, id, values) : createContractor(userId, values),
    onSuccess: () => invalidateWrite(queryClient, "contractor", userId),
  });
}
