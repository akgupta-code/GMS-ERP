import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchSawingTable } from "@/fetchers/sawing";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { sawingKeys } from "@/queries/sawing/keys";
import type { SawingTableParams } from "@/types/sawing";

/**
 * One page of sawing jobs for the active search, facets, date range and page. The previous page
 * stays on screen while the next request loads.
 */
export function useSawingTable(userId: string, params: SawingTableParams, enabled = true) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchSawingTable(userId, params, signal),
    queryKey: sawingKeys.table(userId, params),
  });
}
