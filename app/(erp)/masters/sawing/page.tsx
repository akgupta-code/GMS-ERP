import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Sawing machines · Granite ERP",
};

export default function SawingMachinesPage() {
  return <MastersWorkspace category="sawing" />;
}
