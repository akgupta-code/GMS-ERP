import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Transport rates · Granite ERP",
};

export default function TransportRatesPage() {
  return <MastersWorkspace category="transport" />;
}
