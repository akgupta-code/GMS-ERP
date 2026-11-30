import { useMutation, useQueryClient } from "@tanstack/react-query";
import { reviewSaleDispatch } from "@/fetchers/sale-bookings";
import type { SaleBookingDispatchReviewInput } from "@/lib/validations/sale-booking-input";
import { invalidateWrite } from "@/queries/invalidation";

interface ReviewSaleDispatchInput {
  bookingId: string;
  input: SaleBookingDispatchReviewInput;
}

export function useReviewSaleDispatch(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, input }: ReviewSaleDispatchInput) =>
      reviewSaleDispatch(userId, bookingId, input),
    onSuccess: () => invalidateWrite(queryClient, "dispatch", userId),
  });
}
