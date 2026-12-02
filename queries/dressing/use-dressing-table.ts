import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchDressingTable } from "@/fetchers/dressing";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { dressingKeys } from "@/queries/dressing/keys";
import type { DressingTableParams } from "@/types/dressing";

/**
 * One page of dressing entries for the active search, facets, date range and page. The previous
 * page stays on screen while the next request loads.
 */
export function useDressingTable(userId: string, params: DressingTableParams, enabled = true) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchDressingTable(userId, params, signal),
    queryKey: dressingKeys.table(userId, params),
  });
}
