import type { Metadata } from "next";
import { ProcessingFormPage } from "@/components/workspaces/processing/processing-form-page";

export const metadata: Metadata = {
  title: "Processing · Granite ERP",
};

export default function EditProcessingPage() {
  return <ProcessingFormPage mode="edit" />;
}
