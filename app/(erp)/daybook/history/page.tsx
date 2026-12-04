import type { Metadata } from "next";
import { DaybookHistoryWorkspace } from "@/components/workspaces/daybook/daybook-history-workspace";

export const metadata: Metadata = {
  title: "Day book history · Granite ERP",
};

export default function DaybookHistoryPage() {
  return <DaybookHistoryWorkspace />;
}
