import { useMutation, useQueryClient } from "@tanstack/react-query";
import { saveSaleBooking } from "@/fetchers/sale-bookings";
import type { SaleBookingSaveInput } from "@/lib/validations/sale-booking-input";
import { invalidateWrite } from "@/queries/invalidation";

interface SaveSaleBookingInput {
  bookingId: string;
  input: SaleBookingSaveInput;
}

export function useSaveSaleBooking(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, input }: SaveSaleBookingInput) =>
      saveSaleBooking(userId, bookingId, input),
    onSuccess: () => invalidateWrite(queryClient, "booking", userId),
  });
}
