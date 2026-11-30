import { useMutation, useQueryClient } from "@tanstack/react-query";
import { reviewSaleBooking } from "@/fetchers/sale-bookings";
import type { SaleBookingReviewInput } from "@/lib/validations/sale-booking-input";
import { invalidateWrite } from "@/queries/invalidation";

interface ReviewSaleBookingInput {
  bookingId: string;
  input: SaleBookingReviewInput;
}

export function useReviewSaleBooking(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, input }: ReviewSaleBookingInput) =>
      reviewSaleBooking(userId, bookingId, input),
    onSuccess: () => invalidateWrite(queryClient, "booking", userId),
  });
}
