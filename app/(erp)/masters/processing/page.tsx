import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";

export const metadata: Metadata = {
  title: "Processing lines · Granite ERP",
};

export default function ProcessingLinesPage() {
  return <MastersWorkspace category="processing" />;
}
