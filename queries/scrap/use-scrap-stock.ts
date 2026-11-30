import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchScrapStock } from "@/fetchers/scrap";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { scrapKeys } from "@/queries/scrap/keys";
import type { ScrapStockParams } from "@/types/scrap";

/** The grouped scrap stock and its footer totals for the active facets and sort. */
export function useScrapStock(userId: string, params: ScrapStockParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchScrapStock(userId, params, signal),
    queryKey: scrapKeys.stockPage(userId, params),
  });
}
