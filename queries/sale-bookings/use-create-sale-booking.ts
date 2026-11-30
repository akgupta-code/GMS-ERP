import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createSaleBooking } from "@/fetchers/sale-bookings";
import type { SaleBookingCreateInput } from "@/lib/validations/sale-booking-input";
import { invalidateWrite } from "@/queries/invalidation";

export function useCreateSaleBooking(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaleBookingCreateInput) => createSaleBooking(userId, input),
    onSuccess: () => invalidateWrite(queryClient, "booking", userId),
  });
}
