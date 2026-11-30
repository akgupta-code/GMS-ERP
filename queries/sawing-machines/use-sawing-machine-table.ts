import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchSawingMachineTable } from "@/fetchers/sawing-machines";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { sawingMachineKeys } from "@/queries/sawing-machines/keys";
import type { SawingMachineTableParams } from "@/types/sawing-machine";

/**
 * One page of the sawing machine master table for the committed search and sort. The previous
 * page stays on screen while the next request loads.
 */
export function useSawingMachineTable(userId: string, params: SawingMachineTableParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchSawingMachineTable(userId, params, signal),
    queryKey: sawingMachineKeys.table(userId, params),
  });
}
