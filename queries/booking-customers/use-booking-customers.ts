import { useQuery } from "@tanstack/react-query";
import { fetchBookingCustomers } from "@/fetchers/booking-customers";
import { bookingCustomersKeys } from "@/queries/booking-customers/keys";

export function useBookingCustomers(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchBookingCustomers(userId),
    queryKey: bookingCustomersKeys.list(userId),
  });
}
