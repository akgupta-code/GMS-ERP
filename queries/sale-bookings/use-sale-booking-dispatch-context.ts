import { useQuery } from "@tanstack/react-query";
import { fetchSaleBookingDispatchContext } from "@/fetchers/sale-booking-form-context";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";

/**
 * The dispatch form's own read, started when the form opens. Every booking write names it through
 * `queries/invalidation.ts`, so it refreshes with the booking it dispatches.
 */
export function useSaleBookingDispatchContext(
  userId: string,
  bookingNumber: number | null,
  enabled: boolean
) {
  return useQuery({
    enabled: enabled && bookingNumber !== null,
    queryFn: ({ signal }) => fetchSaleBookingDispatchContext(userId, bookingNumber ?? 0, signal),
    queryKey: saleBookingsKeys.dispatchContext(userId, bookingNumber ?? 0),
  });
}
