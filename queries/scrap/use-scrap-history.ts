import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchScrapHistory } from "@/fetchers/scrap";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { scrapKeys } from "@/queries/scrap/keys";
import type { ScrapHistoryParams } from "@/types/scrap";

/**
 * One page of the scrap ledger for the active search, facets, date range and sort. The previous
 * page stays on screen while the next request loads.
 */
export function useScrapHistory(userId: string, params: ScrapHistoryParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchScrapHistory(userId, params, signal),
    queryKey: scrapKeys.historyPage(userId, params),
  });
}
