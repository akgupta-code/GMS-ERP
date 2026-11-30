import type { Metadata } from "next";
import type { ReactNode } from "react";
import { WorkspaceSessionProvider } from "@/components/providers/workspace-session-provider";

export const metadata: Metadata = {
  description: "Manage granite purchases, receiving, and factory operations.",
  title: "Workspace · Granite ERP",
};

/**
 * The workspace frame renders statically. The redirect lives in `proxy.ts` and the session is
 * read in the browser by `WorkspaceSessionProvider`, so a page needs no server render to open.
 */
export default function ErpLayout({ children }: { children: ReactNode }) {
  return <WorkspaceSessionProvider>{children}</WorkspaceSessionProvider>;
}
