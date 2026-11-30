import { useQuery } from "@tanstack/react-query";
import { fetchSaleBookingFormContext } from "@/fetchers/sale-booking-form-context";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";
import type { SaleBookingFormContextParams } from "@/types/sale-bookings";

/**
 * The booking form's or the dispatch form's one read, started when the form opens. Every booking
 * write names it through `queries/invalidation.ts`, so it refreshes with the booking it edits.
 */
export function useSaleBookingFormContext(
  userId: string,
  params: SaleBookingFormContextParams,
  enabled: boolean
) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => fetchSaleBookingFormContext(userId, params, signal),
    queryKey: saleBookingsKeys.formContext(userId, params),
  });
}
