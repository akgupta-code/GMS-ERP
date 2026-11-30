import type { Metadata } from "next";
import { ProcessingWorkspace } from "@/components/workspaces/processing/processing-workspace";

export const metadata: Metadata = {
  title: "Processing · Granite ERP",
};

export default function ProcessingPage() {
  return <ProcessingWorkspace />;
}
