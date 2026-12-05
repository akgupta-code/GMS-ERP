import type { Metadata } from "next";
import { DressingFormPage } from "@/components/workspaces/dressing/dressing-form-page";

export const metadata: Metadata = {
  title: "Dressing · Granite ERP",
};

export default function EditDressingPage() {
  return <DressingFormPage mode="edit" />;
}
