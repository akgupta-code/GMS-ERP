import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Consumables · Granite ERP",
};

export default function ConsumablesPage() {
  return <MastersWorkspace category="stock" />;
}
