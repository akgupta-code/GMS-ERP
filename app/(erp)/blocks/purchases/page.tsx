import type { Metadata } from "next";
import { BlocksWorkspace } from "@/components/workspaces/blocks/blocks-workspace";

export const metadata: Metadata = {
  title: "Block Purchases · Granite ERP",
};

export default function BlockPurchasesPage() {
  return <BlocksWorkspace page="purchases" />;
}
