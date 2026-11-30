import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Customers · Granite ERP",
};

export default function CustomersPage() {
  return <MastersWorkspace category="customers" />;
}
