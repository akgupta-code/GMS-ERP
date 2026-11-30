import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchConsumableTable } from "@/fetchers/consumables";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { consumableKeys } from "@/queries/consumables/keys";
import type { ConsumableTableParams } from "@/types/consumable";

/**
 * One page of the consumable master table for the committed search and sort. The previous page
 * stays on screen while the next request loads.
 */
export function useConsumableTable(userId: string, params: ConsumableTableParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchConsumableTable(userId, params, signal),
    queryKey: consumableKeys.table(userId, params),
  });
}
