import { useQueries } from "@tanstack/react-query";
import { fetchSaleBookingLotSlabs } from "@/fetchers/sale-booking-lot-slabs";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";

/**
 * The picked lots' member slabs, one read per lot, read as the lots are picked and cached under the
 * booking's own key. The form merges the rows into its records and shows a loading row until a lot's
 * read answers; a failed read simply leaves the lot without members, so it is not "still loading".
 */
export function useSaleBookingLotSlabs(
  userId: string,
  lotNumbers: readonly number[],
  bookingNumber: number | null,
  enabled: boolean
) {
  return useQueries({
    combine: (results) => ({
      /** The lots still waiting for their first answer. */
      pending: lotNumbers.filter((_, index) => {
        const result = results[index];
        return result.isPending && !result.isError && result.data === undefined;
      }),
      rows: results.flatMap((result) => (result.data === undefined ? [] : [result.data])),
    }),
    queries: lotNumbers.map((lotNumber) => ({
      enabled,
      queryFn: ({ signal }) => fetchSaleBookingLotSlabs(userId, lotNumber, bookingNumber, signal),
      queryKey: saleBookingsKeys.lotSlabs(userId, bookingNumber, lotNumber),
    })),
  });
}
