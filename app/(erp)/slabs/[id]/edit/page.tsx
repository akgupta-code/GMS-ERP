import type { Metadata } from "next";
import { SlabFormPage } from "@/components/workspaces/slabs/slab-form-page";

export const metadata: Metadata = {
  title: "Slab Register · Granite ERP",
};

export default function EditSlabPage() {
  return <SlabFormPage />;
}
