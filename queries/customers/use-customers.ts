import { useQuery } from "@tanstack/react-query";
import { fetchCustomers } from "@/fetchers/customers";
import { customerKeys } from "@/queries/customers/keys";

export function useCustomers(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchCustomers(userId),
    queryKey: customerKeys.lists(userId),
  });
}
