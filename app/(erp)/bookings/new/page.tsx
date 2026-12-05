import type { Metadata } from "next";
import { BookingNewRoute } from "@/components/workspaces/bookings/booking-new-route";

export const metadata: Metadata = {
  title: "Sale Bookings · Granite ERP",
};

export default function NewBookingPage() {
  return <BookingNewRoute />;
}
