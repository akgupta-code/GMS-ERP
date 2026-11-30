import type { Metadata } from "next";
import { SalesWorkspace } from "@/components/workspaces/sales/sales-workspace";

export const metadata: Metadata = {
  title: "Sales · Granite ERP",
};

export default function SalesPage() {
  return <SalesWorkspace />;
}
