import type { Metadata } from "next";
import { DaybookWorkspace } from "@/components/workspaces/daybook/daybook-workspace";

export const metadata: Metadata = {
  title: "Day book · Granite ERP",
};

export default function DaybookPage() {
  return <DaybookWorkspace />;
}
