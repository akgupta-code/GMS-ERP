import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchCustomerTable } from "@/fetchers/customers";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { customerKeys } from "@/queries/customers/keys";
import type { CustomerTableParams } from "@/types/customer";

/**
 * One page of the customer master table for the committed search and sort. The previous page
 * stays on screen while the next request loads.
 */
export function useCustomerTable(userId: string, params: CustomerTableParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchCustomerTable(userId, params, signal),
    queryKey: customerKeys.table(userId, params),
  });
}
