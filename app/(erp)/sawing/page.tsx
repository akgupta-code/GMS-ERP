import type { Metadata } from "next";
import { SawingWorkspace } from "@/components/workspaces/sawing/sawing-workspace";

export const metadata: Metadata = {
  title: "Sawing · Granite ERP",
};

export default function SawingPage() {
  return <SawingWorkspace />;
}
