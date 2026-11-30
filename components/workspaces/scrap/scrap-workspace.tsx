"use client";

import { SlabScrapDialog } from "@/components/modals/slab-scrap-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import { ScrapInventory } from "@/components/workspaces/scrap/scrap-inventory";
import { useSlabScrap } from "@/hooks/use-slab-scrap";
import { useStageCounts } from "@/queries/stage-counts/use-stage-counts";

export function ScrapWorkspace() {
  const userId = useSessionUserId();
  // The stage counts are the page's own badge read, so the create action waits for that one
  // request instead of a shared list load.
  const { isPending } = useStageCounts(userId);
  const scrap = useSlabScrap();
  return (
    <>
      <WorkspaceContent>
        <ScrapInventory loading={isPending} onScrap={scrap.openScrap} userId={userId} />
      </WorkspaceContent>
      <SlabScrapDialog onOpenChange={scrap.onOpenChange} onSave={scrap.onSave} open={scrap.open} />
    </>
  );
}
