import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchLotTable } from "@/fetchers/lots";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { lotsKeys } from "@/queries/lots/keys";
import type { LotTableParams } from "@/types/lots";

/**
 * One page of lots for the active search, facets, ranges, date range and page. The previous page
 * stays on screen while the next request loads.
 */
export function useLotTable(userId: string, params: LotTableParams, enabled = true) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchLotTable(userId, params, signal),
    queryKey: lotsKeys.table(userId, params),
  });
}
