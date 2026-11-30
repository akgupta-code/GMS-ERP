import { useQuery } from "@tanstack/react-query";
import { fetchSaleBookingFilterOptions } from "@/fetchers/sale-bookings";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";

/** The colours, quarries, customers and pricing values the bookings filter sheet offers. */
export function useSaleBookingFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchSaleBookingFilterOptions(userId, signal),
    queryKey: saleBookingsKeys.filterOptions(userId),
  });
}
