import type { Metadata } from "next";
import { ScrapWorkspace } from "@/components/workspaces/scrap/scrap-workspace";

export const metadata: Metadata = {
  title: "Scrap Inventory · Granite ERP",
};

export default function NewScrapPage() {
  return <ScrapWorkspace recording />;
}
