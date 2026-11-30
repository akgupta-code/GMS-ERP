import { redirect } from "next/navigation";
import { BOOKINGS_PATH } from "@/constants/erp-navigation";

export default function DispatchesPage() {
  redirect(BOOKINGS_PATH);
}
