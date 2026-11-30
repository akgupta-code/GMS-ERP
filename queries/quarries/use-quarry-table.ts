import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchQuarryTable } from "@/fetchers/quarries";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { quarryKeys } from "@/queries/quarries/keys";
import type { QuarryTableParams } from "@/types/quarry";

/**
 * One page of the quarry master table for the committed search and sort. The previous page stays
 * on screen while the next request loads.
 */
export function useQuarryTable(userId: string, params: QuarryTableParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchQuarryTable(userId, params, signal),
    queryKey: quarryKeys.table(userId, params),
  });
}
