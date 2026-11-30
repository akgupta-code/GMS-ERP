import { fetchClient } from "@/lib/api-utils";
import type { BookingCustomer } from "@/types/sale-bookings";

export function fetchBookingCustomers(userId: string): Promise<BookingCustomer[]> {
  return fetchClient("/api/booking-customers", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}
