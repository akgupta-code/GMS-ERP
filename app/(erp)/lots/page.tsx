import type { Metadata } from "next";
import { LotsWorkspace } from "@/components/workspaces/lots/lots-workspace";
import { BOOKINGS_PATH } from "@/constants/erp-navigation";

export const metadata: Metadata = {
  title: "Inventory · Granite ERP",
};

export default function LotsPage() {
  return <LotsWorkspace bookingsPath={BOOKINGS_PATH} />;
}
