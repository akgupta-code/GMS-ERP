import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchTransportRateTable } from "@/fetchers/transport-rates";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { transportRateKeys } from "@/queries/transport-rates/keys";
import type { TransportRateTableParams } from "@/types/transport-rate";

/**
 * One page of the transport rate master table for the committed search and sort. The previous
 * page stays on screen while the next request loads.
 */
export function useTransportRateTable(userId: string, params: TransportRateTableParams) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchTransportRateTable(userId, params, signal),
    queryKey: transportRateKeys.table(userId, params),
  });
}
