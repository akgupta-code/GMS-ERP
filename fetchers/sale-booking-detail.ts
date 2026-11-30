import { fetchClient } from "@/lib/api-utils";
import type { SaleBookingDetail } from "@/types/sale-booking-detail";

/**
 * One booking's details sheet, addressed by its `BKG-n` reference: the progress cells, readiness,
 * remaining tables, completed loads and the pending change or dispatch request. The caller's
 * `signal` cancels a stale read.
 */
export function fetchSaleBookingDetail(
  userId: string,
  bookingCode: string,
  signal: AbortSignal
): Promise<SaleBookingDetail> {
  return fetchClient(`/api/sale-bookings/detail/${encodeURIComponent(bookingCode)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
