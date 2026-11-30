import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Carriers · Granite ERP",
};

export default function CarriersPage() {
  return <MastersWorkspace category="carriers" />;
}
