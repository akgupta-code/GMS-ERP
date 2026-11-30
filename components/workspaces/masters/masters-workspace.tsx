"use client";

import { MasterDataManager } from "@/components/admin/master-data-manager";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import type { MasterCategory } from "@/lib/masters/master-data";

interface MastersWorkspaceProps {
  category?: MasterCategory;
  /** The route tree's master section; the directory's cards link inside it. */
  masterBasePath?: string;
}

export function MastersWorkspace({ category, masterBasePath }: MastersWorkspaceProps) {
  return (
    <WorkspaceContent fixedTable>
      <MasterDataManager
        category={category ?? null}
        key={category ?? "directory"}
        masterBasePath={masterBasePath}
      />
    </WorkspaceContent>
  );
}
