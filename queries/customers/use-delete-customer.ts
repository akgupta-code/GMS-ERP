import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteCustomer } from "@/fetchers/customers";
import { invalidateWrite } from "@/queries/invalidation";

interface DeleteCustomerInput {
  id: string;
  version: number;
}

export function useDeleteCustomer(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: DeleteCustomerInput) => deleteCustomer(userId, id, version),
    onSuccess: () => invalidateWrite(queryClient, "customer", userId),
  });
}
