import type { Metadata } from "next";
import { LotFormPage } from "@/components/workspaces/lots/lots-form-page";

export const metadata: Metadata = {
  title: "Inventory · Granite ERP",
};

export default function NewLotPage() {
  return <LotFormPage mode="new" />;
}
