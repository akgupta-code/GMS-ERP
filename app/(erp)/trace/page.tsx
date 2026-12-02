import type { Metadata } from "next";
import { TraceWorkspace } from "@/components/workspaces/trace/trace-workspace";

export const metadata: Metadata = {
  title: "Trace · Granite ERP",
};

export default function TracePage() {
  return <TraceWorkspace />;
}
