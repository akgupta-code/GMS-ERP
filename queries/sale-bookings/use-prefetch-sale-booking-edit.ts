"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchSaleBookingDetail } from "@/fetchers/sale-booking-detail";
import { fetchSaleBookingFormContext } from "@/fetchers/sale-booking-form-context";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";
import { bookingNumber } from "@/utils/booking-form";

/**
 * Starts a booking's edit reads when its Actions menu opens: the booking detail the edit gate reads,
 * and the form context the edit route opens with (no lots yet, as the route's first read has none).
 * Both keep the app's stale time, the same one the edit route's own reads use, so a prefetch is not
 * fetched again while the read is fresh.
 */
export function usePrefetchSaleBookingEdit(userId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (reference: string) => {
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchSaleBookingDetail(userId, reference, signal),
        queryKey: saleBookingsKeys.detail(userId, reference),
      });
      const params = { bookingNumber: bookingNumber(reference), lotNumbers: [] };
      if (params.bookingNumber === null) return;
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchSaleBookingFormContext(userId, params, signal),
        queryKey: saleBookingsKeys.formContext(userId, params),
      });
    },
    [queryClient, userId]
  );
}
