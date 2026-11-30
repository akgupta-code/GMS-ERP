import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cancelSaleBooking } from "@/fetchers/sale-bookings";
import type { SaleBookingCancelInput } from "@/lib/validations/sale-booking-input";
import { invalidateWrite } from "@/queries/invalidation";

interface CancelSaleBookingInput {
  bookingId: string;
  input: SaleBookingCancelInput;
}

export function useCancelSaleBooking(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, input }: CancelSaleBookingInput) =>
      cancelSaleBooking(userId, bookingId, input),
    onSuccess: () => invalidateWrite(queryClient, "booking", userId),
  });
}
