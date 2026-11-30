import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchCarrierTable } from "@/fetchers/carriers";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { carrierKeys } from "@/queries/carriers/keys";
import type { CarrierTableParams } from "@/types/carrier";

/**
 * One page of the carriers master table for the committed search and sort. The previous page
 * stays on screen while the next request loads.
 */
export function useCarrierTable(userId: string, params: CarrierTableParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchCarrierTable(userId, params, signal),
    queryKey: carrierKeys.table(userId, params),
  });
}
