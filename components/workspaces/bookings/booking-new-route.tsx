"use client";

import { useSearchParams } from "next/navigation";
import { BookingFormPage } from "@/components/workspaces/bookings/booking-form-page";
import { BookingsWorkspace } from "@/components/workspaces/bookings/bookings-workspace";

/**
 * `/bookings/new`: the customer picker over the bookings list, until a customer (or a saved draft)
 * names the booking form, which then replaces the picker with a replace.
 */
export function BookingNewRoute() {
  const params = useSearchParams();
  if (params.has("customerId") || params.has("draft")) return <BookingFormPage mode="new" />;
  return <BookingsWorkspace picker />;
}
