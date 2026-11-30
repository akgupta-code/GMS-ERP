import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Quarries · Granite ERP",
};

export default function QuarriesPage() {
  return <MastersWorkspace category="quarries" />;
}
