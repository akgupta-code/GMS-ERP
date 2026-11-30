import { useMutation, useQueryClient } from "@tanstack/react-query";
import { withdrawSaleDispatch } from "@/fetchers/sale-bookings";
import type { SaleBookingDispatchWithdrawInput } from "@/lib/validations/sale-booking-input";
import { invalidateWrite } from "@/queries/invalidation";

interface WithdrawSaleDispatchInput {
  bookingId: string;
  input: SaleBookingDispatchWithdrawInput;
}

export function useWithdrawSaleDispatch(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, input }: WithdrawSaleDispatchInput) =>
      withdrawSaleDispatch(userId, bookingId, input),
    onSuccess: () => invalidateWrite(queryClient, "dispatchRequest", userId),
  });
}
