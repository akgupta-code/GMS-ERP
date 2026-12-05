"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DaybookQuickAddSheet } from "@/components/sheets/daybook-quick-add-sheet";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import { HomeSections } from "@/components/workspaces/home/home-sections";
import { BLOCKS_BASE_PATH } from "@/constants/erp-navigation";
import { useMobileViewport } from "@/hooks/use-mobile";
import { getHomeGroups } from "@/lib/shell/home";
import { getSectionCounts } from "@/lib/shell/navigation";
import { useStageCounts } from "@/queries/stage-counts/use-stage-counts";

export function HomeWorkspace() {
  const { role } = useRole();
  const router = useRouter();
  // Undefined until the first effect reads the viewport, so neither view paints or redirects early.
  const isMobile = useMobileViewport();
  const userId = useSessionUserId();
  const { data: stageCountData } = useStageCounts(userId);
  const [entryOpen, setEntryOpen] = useState(false);
  const openEntry = useCallback(() => setEntryOpen(true), []);
  const groups = useMemo(
    () => getHomeGroups(role, stageCountData ? getSectionCounts(stageCountData) : undefined),
    [role, stageCountData]
  );
  useEffect(() => {
    // Desktop has the sidebar and no home view, so it moves on to the blocks overview.
    if (isMobile === false) router.replace(BLOCKS_BASE_PATH);
  }, [isMobile, router]);
  if (isMobile !== true) return null;
  return (
    <>
      <WorkspaceContent>
        <HomeSections groups={groups} onNewDaybookEntry={openEntry} />
      </WorkspaceContent>
      <DaybookQuickAddSheet onOpenChange={setEntryOpen} open={entryOpen} />
    </>
  );
}
