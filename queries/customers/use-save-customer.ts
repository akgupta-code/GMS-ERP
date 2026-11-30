import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createCustomer, updateCustomer } from "@/fetchers/customers";
import { invalidateWrite } from "@/queries/invalidation";
import type { CustomerInput } from "@/types/customer";

interface SaveCustomerInput {
  id: string | null;
  values: CustomerInput;
}

export function useSaveCustomer(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: SaveCustomerInput) =>
      id ? updateCustomer(userId, id, values) : createCustomer(userId, values),
    onSuccess: () => invalidateWrite(queryClient, "customer", userId),
  });
}
