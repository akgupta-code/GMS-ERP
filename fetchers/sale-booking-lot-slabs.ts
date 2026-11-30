import { fetchClient } from "@/lib/api-utils";
import type { BookingLotSlabs } from "@/types/sale-bookings";

/**
 * One picked lot's member slabs, read when the lot is picked or a recovered draft names it. The
 * booking being edited keeps its own slabs free (`reserved` excludes them).
 */
export function fetchSaleBookingLotSlabs(
  userId: string,
  lotNumber: number,
  bookingNumber: number | null,
  signal: AbortSignal
): Promise<BookingLotSlabs> {
  const search = new URLSearchParams({ lot: String(lotNumber) });
  if (bookingNumber !== null) {
    search.set("booking", String(bookingNumber));
  }
  return fetchClient(`/api/sale-bookings/lot-slabs?${search.toString()}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
