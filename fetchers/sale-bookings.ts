import { fetchClient } from "@/lib/api-utils";
import type {
  SaleBookingCancelInput,
  SaleBookingCreateInput,
  SaleBookingDispatchInput,
  SaleBookingDispatchRequestInput,
  SaleBookingDispatchReviewInput,
  SaleBookingDispatchWithdrawInput,
  SaleBookingReviewInput,
  SaleBookingSaveInput,
} from "@/lib/validations/sale-booking-input";
import type {
  SaleBookingCancelled,
  SaleBookingDispatched,
  SaleBookingDispatchRequested,
  SaleBookingDispatchReviewed,
  SaleBookingFilterOptions,
  SaleBookingSaved,
  SaleBookingTablePage,
  SaleBookingTableParams,
  SaleBookingTotals,
} from "@/types/sale-bookings";

export function fetchSaleBookingTotals(userId: string): Promise<SaleBookingTotals> {
  return fetchClient("/api/sale-bookings/totals", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}

function appendList(params: URLSearchParams, key: string, values: readonly string[]) {
  for (const value of values) {
    params.append(key, value);
  }
}

export function fetchSaleBookingTable(
  userId: string,
  query: SaleBookingTableParams,
  signal: AbortSignal
): Promise<SaleBookingTablePage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  });
  if (query.q) {
    params.set("q", query.q);
  }
  if (query.from) {
    params.set("from", query.from);
  }
  if (query.to) {
    params.set("to", query.to);
  }
  if (query.sort && query.dir) {
    params.set("sort", query.sort);
    params.set("dir", query.dir);
  }
  for (const [key, values] of Object.entries(query.facets)) {
    appendList(params, key, values);
  }
  return fetchClient(`/api/sale-bookings/table?${params}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function fetchSaleBookingFilterOptions(
  userId: string,
  signal: AbortSignal
): Promise<SaleBookingFilterOptions> {
  return fetchClient("/api/sale-bookings/filter-options", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}

export function createSaleBooking(
  userId: string,
  input: SaleBookingCreateInput
): Promise<SaleBookingSaved> {
  return fetchClient("/api/sale-bookings", {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

/** An employee's save is a proposal; the response's `pendingChange` says which one happened. */
export function saveSaleBooking(
  userId: string,
  bookingId: string,
  input: SaleBookingSaveInput
): Promise<SaleBookingSaved> {
  return fetchClient(`/api/sale-bookings/${bookingId}`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "PATCH",
  });
}

export function reviewSaleBooking(
  userId: string,
  bookingId: string,
  input: SaleBookingReviewInput
): Promise<SaleBookingSaved> {
  return fetchClient(`/api/sale-bookings/${bookingId}/review`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

/** Administrator only. The revision is the booking's `revision`, sent as `?revision=` (bookings use revisions, not versions). */
export function deleteSaleBooking(
  userId: string,
  bookingId: string,
  revision: number
): Promise<void> {
  return fetchClient(`/api/sale-bookings/${bookingId}?revision=${revision}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "DELETE",
  });
}

export function cancelSaleBooking(
  userId: string,
  bookingId: string,
  input: SaleBookingCancelInput
): Promise<SaleBookingCancelled> {
  return fetchClient(`/api/sale-bookings/${bookingId}/cancel`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function dispatchSaleBooking(
  userId: string,
  bookingId: string,
  input: SaleBookingDispatchInput
): Promise<SaleBookingDispatched> {
  return fetchClient(`/api/sale-bookings/${bookingId}/dispatch`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

/** An employee's dispatch: the server records a request for an administrator to review. */
export function requestSaleDispatch(
  userId: string,
  bookingId: string,
  input: SaleBookingDispatchRequestInput
): Promise<SaleBookingDispatchRequested> {
  return fetchClient(`/api/sale-bookings/${bookingId}/dispatch-request`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function reviewSaleDispatch(
  userId: string,
  bookingId: string,
  input: SaleBookingDispatchReviewInput
): Promise<SaleBookingDispatchReviewed> {
  return fetchClient(`/api/sale-bookings/${bookingId}/dispatch-request/review`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}

export function withdrawSaleDispatch(
  userId: string,
  bookingId: string,
  input: SaleBookingDispatchWithdrawInput
): Promise<SaleBookingDispatchRequested> {
  return fetchClient(`/api/sale-bookings/${bookingId}/dispatch-request/withdraw`, {
    body: JSON.stringify(input),
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    method: "POST",
  });
}
