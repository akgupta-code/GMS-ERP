import type { Metadata } from "next";
import { BookingsWorkspace } from "@/components/workspaces/bookings/bookings-workspace";

export const metadata: Metadata = {
  title: "Sale Bookings · Granite ERP",
};

export default function BookingsPage() {
  return <BookingsWorkspace />;
}
