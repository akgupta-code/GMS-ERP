import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Contractors · Granite ERP",
};

export default function ContractorsPage() {
  return <MastersWorkspace category="contractors" />;
}
