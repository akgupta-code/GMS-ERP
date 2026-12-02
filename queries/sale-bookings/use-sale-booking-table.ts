import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchSaleBookingTable } from "@/fetchers/sale-bookings";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";
import type { SaleBookingTableParams } from "@/types/sale-bookings";

/**
 * One page of the bookings table for the active search, facets, status tab, date range and sort.
 * The previous page stays on screen while the next request loads. A dispatch request waits for
 * another member's decision, so the page polls every 30 seconds while the read says one exists
 * anywhere in the bookings, as the old list query did.
 */
export function useSaleBookingTable(
  userId: string,
  params: SaleBookingTableParams,
  enabled = true
) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchSaleBookingTable(userId, params, signal),
    queryKey: saleBookingsKeys.table(userId, params),
    refetchInterval: (query) => (query.state.data?.pendingDispatch ? 30_000 : false),
  });
}
