import type { Metadata } from "next";
import { DressingWorkspace } from "@/components/workspaces/dressing/dressing-workspace";
export const metadata: Metadata = {
  title: "Dressing · Granite ERP",
};

export default function PiecesPage() {
  return <DressingWorkspace />;
}
