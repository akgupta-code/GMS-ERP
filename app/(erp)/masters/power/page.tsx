import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Power cost · Granite ERP",
};

export default function PowerCostPage() {
  return <MastersWorkspace category="power" />;
}
