import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchProcessingLineTable } from "@/fetchers/processing-lines";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { processingLineKeys } from "@/queries/processing-lines/keys";
import type { ProcessingLineTableParams } from "@/types/processing-line";

/**
 * One page of the processing line master table for the committed search and sort. The previous
 * page stays on screen while the next request loads.
 */
export function useProcessingLineTable(userId: string, params: ProcessingLineTableParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchProcessingLineTable(userId, params, signal),
    queryKey: processingLineKeys.table(userId, params),
  });
}
