import type { Metadata } from "next";
import { BlocksOverviewPage } from "@/components/workspaces/blocks/blocks-overview-page";

export const metadata: Metadata = {
  title: "Blocks · Granite ERP",
};

export default function BlocksPage() {
  return <BlocksOverviewPage />;
}
