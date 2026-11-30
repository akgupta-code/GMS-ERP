import { useMutation, useQueryClient } from "@tanstack/react-query";
import { requestSaleDispatch } from "@/fetchers/sale-bookings";
import type { SaleBookingDispatchRequestInput } from "@/lib/validations/sale-booking-input";
import { invalidateWrite } from "@/queries/invalidation";

interface RequestSaleDispatchInput {
  bookingId: string;
  input: SaleBookingDispatchRequestInput;
}

export function useRequestSaleDispatch(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, input }: RequestSaleDispatchInput) =>
      requestSaleDispatch(userId, bookingId, input),
    onSuccess: () => invalidateWrite(queryClient, "dispatchRequest", userId),
  });
}
