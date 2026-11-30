import { useQuery } from "@tanstack/react-query";
import { fetchSaleBookingDetail } from "@/fetchers/sale-booking-detail";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";

/**
 * One booking's details sheet, read when the sheet opens. A pending dispatch waits for another
 * member's decision, so the sheet polls while one exists — as the old list-backed sheet did — and
 * stops by itself once the request is resolved.
 */
export function useSaleBookingDetail(userId: string, bookingCode: string | undefined) {
  return useQuery({
    enabled: bookingCode !== undefined,
    queryFn: ({ signal }) => fetchSaleBookingDetail(userId, bookingCode ?? "", signal),
    queryKey: saleBookingsKeys.detail(userId, bookingCode ?? ""),
    refetchInterval: (query) => (query.state.data?.pendingDispatch ? 30_000 : false),
  });
}
