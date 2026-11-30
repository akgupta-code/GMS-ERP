import { useQuery } from "@tanstack/react-query";
import { fetchSaleBookingTotals } from "@/fetchers/sale-bookings";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";

export function useSaleBookingTotals(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchSaleBookingTotals(userId),
    queryKey: saleBookingsKeys.totals(userId),
  });
}
