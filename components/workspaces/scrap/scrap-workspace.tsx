"use client";

import { useCallback, useEffect, useState } from "react";
import { SlabScrapDialog } from "@/components/modals/slab-scrap-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import { ScrapInventory } from "@/components/workspaces/scrap/scrap-inventory";
import { useMobileBackNavigation } from "@/hooks/use-mobile-back-navigation";
import { useSlabScrap } from "@/hooks/use-slab-scrap";
import { useWorkspaceEntry } from "@/hooks/use-workspace-entry";
import { useWorkspaceReturn } from "@/hooks/use-workspace-navigation";
import type { WorkspaceReturn } from "@/lib/workspace-return";
import { useStageCounts } from "@/queries/stage-counts/use-stage-counts";
import type { SlabScrapInput } from "@/types/slab-scrap";

export function ScrapWorkspace() {
  const userId = useSessionUserId();
  // The stage counts are the page's own badge read, so the create action waits for that one
  // request instead of a shared list load.
  const { isPending } = useStageCounts(userId);
  const scrap = useSlabScrap();
  const { onOpenChange, onSave, open, openScrap } = scrap;
  const { dismiss, entry, returnTo: routeReturn } = useWorkspaceEntry();
  const leaveScrap = useWorkspaceReturn();
  // Only a dialog that an entry with `from` opened returns; the button's dialog closes as before.
  const [returnTo, setReturnTo] = useState<WorkspaceReturn | null>(null);
  useEffect(() => {
    // The entry waits for the same stage counts the button's loading state waits for.
    if (entry === null || isPending) return;
    if (entry.action === "new") {
      setReturnTo(routeReturn);
      openScrap();
    }
    dismiss();
  }, [dismiss, entry, isPending, openScrap, routeReturn]);
  const closeScrap = useCallback(
    (nextOpen: boolean) => {
      onOpenChange(nextOpen);
      if (nextOpen || returnTo === null) return;
      setReturnTo(null);
      leaveScrap(returnTo);
    },
    [leaveScrap, onOpenChange, returnTo]
  );
  const saveScrap = useCallback(
    async (input: SlabScrapInput) => {
      await onSave(input);
      if (returnTo === null) return;
      setReturnTo(null);
      leaveScrap(returnTo);
    },
    [leaveScrap, onSave, returnTo]
  );
  const backToOrigin = useCallback(() => closeScrap(false), [closeScrap]);
  useMobileBackNavigation(open && returnTo !== null, backToOrigin);
  return (
    <>
      <WorkspaceContent>
        <ScrapInventory loading={isPending} onScrap={openScrap} userId={userId} />
      </WorkspaceContent>
      <SlabScrapDialog onOpenChange={closeScrap} onSave={saveScrap} open={open} />
    </>
  );
}
