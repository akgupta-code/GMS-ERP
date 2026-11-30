import type { Metadata } from "next";
import { SlabsWorkspace } from "@/components/workspaces/slabs/slabs-workspace";

export const metadata: Metadata = {
  title: "Slab Register · Granite ERP",
};

export default function SlabsPage() {
  return <SlabsWorkspace />;
}
