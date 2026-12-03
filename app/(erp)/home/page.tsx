import type { Metadata } from "next";
import { HomeWorkspace } from "@/components/workspaces/home/home-workspace";

export const metadata: Metadata = {
  title: "Home · Granite ERP",
};

export default function HomePage() {
  return <HomeWorkspace />;
}
