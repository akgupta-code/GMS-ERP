import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Dressing machines · Granite ERP",
};

export default function DressingMachinesPage() {
  return <MastersWorkspace category="dressing" />;
}
