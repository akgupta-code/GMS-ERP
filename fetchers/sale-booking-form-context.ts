import { fetchClient } from "@/lib/api-utils";
import type { SaleBookingFormContext, SaleBookingFormContextParams } from "@/types/sale-bookings";

/**
 * The booking form's bounded read, addressed by the booking being edited and the lots a recovered
 * draft names. The caller's `signal` cancels a stale read.
 */
export function fetchSaleBookingFormContext(
  userId: string,
  params: SaleBookingFormContextParams,
  signal: AbortSignal
): Promise<SaleBookingFormContext> {
  const search = new URLSearchParams();
  if (params.bookingNumber !== null) {
    search.set("booking", String(params.bookingNumber));
  }
  if (params.lotNumbers.length > 0) {
    search.set("lots", params.lotNumbers.join(","));
  }
  const query = search.size > 0 ? `?${search.toString()}` : "";
  return fetchClient(`/api/sale-bookings/form-context${query}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

/**
 * The dispatch form's own read: the booking row and its lots only. It carries the same envelope as
 * the booking form's read, so the workspace maps both the same way.
 */
export function fetchSaleBookingDispatchContext(
  userId: string,
  bookingNumber: number,
  signal: AbortSignal
): Promise<SaleBookingFormContext> {
  return fetchClient(`/api/sale-bookings/dispatch-context?booking=${bookingNumber}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
