import type { Metadata } from "next";
import { ReceivingFormPage } from "@/components/workspaces/receiving/receiving-form-page";

export const metadata: Metadata = {
  title: "Blocks Received · Granite ERP",
};

export default function EditReceivingPage() {
  return <ReceivingFormPage mode="edit" />;
}
