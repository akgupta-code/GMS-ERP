import type { Metadata } from "next";
import { SawingFormPage } from "@/components/workspaces/sawing/sawing-form-page";

export const metadata: Metadata = {
  title: "Sawing · Granite ERP",
};

export default function EditSawingPage() {
  return <SawingFormPage mode="edit" />;
}
