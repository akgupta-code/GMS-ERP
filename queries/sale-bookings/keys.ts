import type { SaleBookingFormContextParams, SaleBookingTableParams } from "@/types/sale-bookings";

/**
 * Each read has its own subtree so the invalidation map (`queries/invalidation.ts`) can refresh
 * exactly the open reads a write can change. Only the paged table sits under the list.
 */
export const saleBookingsKeys = {
  all: ["sale-bookings"] as const,
  detail: (userId: string, bookingId: string) =>
    [...saleBookingsKeys.details(userId), bookingId] as const,
  /** Every open booking sheet. */
  details: (userId: string) => [...saleBookingsKeys.all, "detail", userId] as const,
  /** The dispatch form's own read, one booking. */
  dispatchContext: (userId: string, bookingNumber: number) =>
    [...saleBookingsKeys.dispatchContexts(userId), bookingNumber] as const,
  /** Every open dispatch form. */
  dispatchContexts: (userId: string) =>
    [...saleBookingsKeys.all, "dispatch-context", userId] as const,
  filterOptions: (userId: string) => [...saleBookingsKeys.all, "filter-options", userId] as const,
  formContext: (userId: string, params: SaleBookingFormContextParams) =>
    [...saleBookingsKeys.formContexts(userId), params] as const,
  /** Every open booking form. */
  formContexts: (userId: string) => [...saleBookingsKeys.all, "form-context", userId] as const,
  list: (userId: string) => [...saleBookingsKeys.all, "list", userId] as const,
  /** The lot picker's pages, one entry per search; one page size under it. */
  lotCandidates: (userId: string, bookingNumber: number | null, search: string) =>
    [...saleBookingsKeys.lotCandidatesAll(userId, bookingNumber), search] as const,
  /** Every open lot picker; a save refreshes the pages on screen. */
  lotCandidatesAll: (userId: string, bookingNumber: number | null) =>
    [...saleBookingsKeys.lotCandidatesRoot(userId), bookingNumber] as const,
  /** Every lot picker of one user, whatever the booking. */
  lotCandidatesRoot: (userId: string) =>
    [...saleBookingsKeys.all, "lot-candidates", userId] as const,
  /** One picked lot's member slabs; the booking number scopes the reservation flags. */
  lotSlabs: (userId: string, bookingNumber: number | null, lotNumber: number) =>
    [...saleBookingsKeys.lotSlabsAll(userId), bookingNumber, lotNumber] as const,
  /** Every picked-lot read; a save refreshes the open ones. */
  lotSlabsAll: (userId: string) => [...saleBookingsKeys.all, "lot-slabs", userId] as const,
  table: (userId: string, params: SaleBookingTableParams) =>
    [...saleBookingsKeys.list(userId), "table", params] as const,
  totals: (userId: string) => [...saleBookingsKeys.all, "totals", userId] as const,
};
