import type { Metadata } from "next";
import { ReceivingWorkspace } from "@/components/workspaces/receiving/receiving-workspace";
export const metadata: Metadata = {
  title: "Blocks Received · Granite ERP",
};

export default function BlocksReceivedPage() {
  return <ReceivingWorkspace />;
}
