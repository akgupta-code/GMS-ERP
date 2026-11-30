import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchDressingMachineTable } from "@/fetchers/dressing-machines";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { dressingMachineKeys } from "@/queries/dressing-machines/keys";
import type { DressingMachineTableParams } from "@/types/dressing-machine";

/**
 * One page of the dressing machine master table for the committed search and sort. The previous
 * page stays on screen while the next request loads.
 */
export function useDressingMachineTable(userId: string, params: DressingMachineTableParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchDressingMachineTable(userId, params, signal),
    queryKey: dressingMachineKeys.table(userId, params),
  });
}
