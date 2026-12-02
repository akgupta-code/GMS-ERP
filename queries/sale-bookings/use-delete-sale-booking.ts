import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteSaleBooking } from "@/fetchers/sale-bookings";
import { invalidateWrite } from "@/queries/invalidation";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";

interface DeleteSaleBookingInput {
  /** The booking's `BKG-n` reference, which keys its open details sheet. */
  bookingCode: string;
  bookingId: string;
  /** The revision the row was read at; a changed booking is refused. */
  revision: number;
}

export function useDeleteSaleBooking(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, revision }: DeleteSaleBookingInput) =>
      deleteSaleBooking(userId, bookingId, revision),
    // A refusal can mean the row was stale, so the reads refresh on failure too.
    onSettled: (_data, _error, { bookingCode }) =>
      invalidateWrite(
        queryClient,
        "bookingDelete",
        userId,
        saleBookingsKeys.detail(userId, bookingCode)
      ),
  });
}
