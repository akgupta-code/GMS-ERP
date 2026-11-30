import type { Metadata } from "next";
import { BookingsWorkspace } from "@/components/workspaces/bookings/bookings-workspace";
import { LOTS_PATH } from "@/constants/erp-navigation";

export const metadata: Metadata = {
  title: "Sale Bookings · Granite ERP",
};

export default function BookingsPage() {
  return <BookingsWorkspace lotsPath={LOTS_PATH} />;
}
