import type { Metadata } from "next";
import { MastersWorkspace } from "@/components/workspaces/masters/masters-workspace";
import { MASTERS_BASE_PATH } from "@/constants/erp-navigation";

export const metadata: Metadata = {
  title: "Master Data · Granite ERP",
};

export default function MastersIndexPage() {
  return <MastersWorkspace masterBasePath={MASTERS_BASE_PATH} />;
}
