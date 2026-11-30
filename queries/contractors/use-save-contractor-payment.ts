import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createContractorPayment, updateContractorPayment } from "@/fetchers/contractors";
import { invalidateWrite } from "@/queries/invalidation";
import type { ContractorPaymentInput } from "@/types/contractor";

interface SaveContractorPaymentInput {
  contractorId: string;
  paymentId: string | null;
  values: ContractorPaymentInput;
}

export function useSaveContractorPayment(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ contractorId, paymentId, values }: SaveContractorPaymentInput) =>
      paymentId
        ? updateContractorPayment(userId, contractorId, paymentId, values)
        : createContractorPayment(userId, contractorId, values),
    onSuccess: () => invalidateWrite(queryClient, "contractorPayment", userId),
  });
}
