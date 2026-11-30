"use client";

import { MasterDataManager } from "@/components/admin/master-data-manager";
import { useMasterData } from "@/components/providers/master-data-provider";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import type { MasterCategory } from "@/lib/masters/master-data";

interface MastersWorkspaceProps {
  category?: MasterCategory;
  /** The route tree's master section; the directory's cards link inside it. */
  masterBasePath?: string;
}

export function MastersWorkspace({ category, masterBasePath }: MastersWorkspaceProps) {
  const { records } = useMasterData();
  return (
    <WorkspaceContent fixedTable>
      <MasterDataManager
        category={category ?? null}
        key={category ?? "directory"}
        masterBasePath={masterBasePath}
        records={records}
      />
    </WorkspaceContent>
  );
}
