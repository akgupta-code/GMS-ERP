import { fetchClient } from "@/lib/api-utils";
import type { PagedOptions } from "@/types/paged-options";
import type { SaleBookingLotCandidate } from "@/types/sale-bookings";

/** What one page of the booking lot picker asks for. */
export interface SaleBookingLotCandidateParams {
  /** The booking being edited, so its own reservations stay available; null for a create. */
  bookingNumber: number | null;
  page: number;
  pageSize: number;
  search: string;
}

/** One page of `booking_lot_candidates`, in the picker's own order (`lot_number desc`). */
export function fetchSaleBookingLotCandidates(
  userId: string,
  params: SaleBookingLotCandidateParams,
  signal: AbortSignal
): Promise<PagedOptions<SaleBookingLotCandidate>> {
  const search = new URLSearchParams();
  if (params.bookingNumber !== null) {
    search.set("booking", String(params.bookingNumber));
  }
  search.set("page", String(params.page));
  search.set("pageSize", String(params.pageSize));
  if (params.search !== "") search.set("search", params.search);
  return fetchClient(`/api/sale-bookings/lot-candidates?${search.toString()}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
