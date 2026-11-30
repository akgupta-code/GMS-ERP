import { useMutation, useQueryClient } from "@tanstack/react-query";
import { dispatchSaleBooking } from "@/fetchers/sale-bookings";
import type { SaleBookingDispatchInput } from "@/lib/validations/sale-booking-input";
import { invalidateWrite } from "@/queries/invalidation";

interface DispatchSaleBookingInput {
  bookingId: string;
  input: SaleBookingDispatchInput;
}

export function useDispatchSaleBooking(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, input }: DispatchSaleBookingInput) =>
      dispatchSaleBooking(userId, bookingId, input),
    onSuccess: () => invalidateWrite(queryClient, "dispatch", userId),
  });
}
