import type { Metadata } from "next";
import { BlockPurchaseFormPage } from "@/components/workspaces/blocks/blocks-purchase-form-page";

export const metadata: Metadata = {
  title: "Block Purchases · Granite ERP",
};

export default function EditBlockPurchasePage() {
  return <BlockPurchaseFormPage mode="edit" />;
}
