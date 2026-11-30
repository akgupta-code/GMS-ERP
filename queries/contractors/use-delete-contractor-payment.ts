import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteContractorPayment } from "@/fetchers/contractors";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteContractorPaymentInput {
  contractorId: string;
  paymentId: string;
  version: number;
}

export function useDeleteContractorPayment(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ contractorId, paymentId, version }: DeleteContractorPaymentInput) =>
      deleteContractorPayment(userId, contractorId, paymentId, version),
    onSuccess: () => invalidateWrite(queryClient, "contractorPayment", userId),
  });
}
