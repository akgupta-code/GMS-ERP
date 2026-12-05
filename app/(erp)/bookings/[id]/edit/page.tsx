import type { Metadata } from "next";
import { BookingFormPage } from "@/components/workspaces/bookings/booking-form-page";

export const metadata: Metadata = {
  title: "Sale Bookings · Granite ERP",
};

export default function EditBookingPage() {
  return <BookingFormPage mode="edit" />;
}
