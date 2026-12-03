import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchProcessingTable } from "@/fetchers/processing";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { processingKeys } from "@/queries/processing/keys";
import type { ProcessingTableParams } from "@/types/processing";

/**
 * One page of processing entries for the active search, facets, date range and page. The
 * previous page stays on screen while the next request loads.
 */
export function useProcessingTable(userId: string, params: ProcessingTableParams, enabled = true) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchProcessingTable(userId, params, signal),
    queryKey: processingKeys.table(userId, params),
  });
}
