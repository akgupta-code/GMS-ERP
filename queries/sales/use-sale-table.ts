import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchSaleTable } from "@/fetchers/sales";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { salesKeys } from "@/queries/sales/keys";
import type { SaleTableParams } from "@/types/sales";

/**
 * One page of the sales register for the active search, facets, date range, sort and page. The
 * previous page stays on screen while the next request loads.
 */
export function useSaleTable(userId: string, params: SaleTableParams, enabled = true) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchSaleTable(userId, params, signal),
    queryKey: salesKeys.table(userId, params),
  });
}
