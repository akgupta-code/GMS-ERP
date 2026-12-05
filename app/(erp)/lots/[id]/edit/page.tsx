import type { Metadata } from "next";
import { LotFormPage } from "@/components/workspaces/lots/lots-form-page";

export const metadata: Metadata = {
  title: "Inventory · Granite ERP",
};

export default function EditLotPage() {
  return <LotFormPage mode="edit" />;
}
