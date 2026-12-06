"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect } from "react";
import { FormContextSkeleton } from "@/components/forms/parts/form-context-state";
import { SlabScrapDialog } from "@/components/modals/slab-scrap-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import { toast } from "@/components/ui/toast";
import { ScrapInventory } from "@/components/workspaces/scrap/scrap-inventory";
import { SCRAP_PATH } from "@/constants/erp-navigation";
import { useFormRouteExit } from "@/hooks/use-form-route-exit";
import { useSlabScrap } from "@/hooks/use-slab-scrap";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";
import { parseFormRouteSearch } from "@/lib/validations/form-route";
import { workspaceEntrySchema } from "@/lib/validations/workspace-entry";
import { useStageCounts } from "@/queries/stage-counts/use-stage-counts";
import type { SlabScrapInput } from "@/types/slab-scrap";
import { getFormRoutePath } from "@/utils/form-route";

const INVALID_LINK = "This workspace link is invalid.";

interface ScrapWorkspaceProps {
  /** `/scrap/new`: Record scrap opens over the inventory, and closing it returns to `from`. */
  recording?: boolean;
}

/**
 * Scrap Inventory. Its Record scrap action is the `/scrap/new` route, which shows the dialog over the
 * same list; closing or saving returns to the page the route names, or to `/scrap`.
 */
export function ScrapWorkspace({ recording = false }: ScrapWorkspaceProps) {
  const userId = useSessionUserId();
  // The stage counts are the page's own badge read, so the create action waits for that one
  // request instead of a shared list load, and the dialog opens once it answers.
  const { isPending } = useStageCounts(userId);
  const { onSave } = useSlabScrap();
  const navigate = useWorkspaceNavigation();
  const router = useRouter();
  const query = useSearchParams().toString();
  const { from } = parseFormRouteSearch("new", query);
  const exit = useFormRouteExit({
    from,
    guard: recording,
    listPath: SCRAP_PATH,
    query,
    section: "scrap",
  });
  const { leaveTo, returnTo } = exit;
  const openScrap = useCallback(
    () => navigate(getFormRoutePath(SCRAP_PATH, { mode: "new" })),
    [navigate]
  );

  // A legacy `?action=new` link opens the route it names, replacing this URL so Back skips it.
  useEffect(() => {
    if (!new URLSearchParams(query).has("action")) return;
    const parsed = workspaceEntrySchema.safeParse(Object.fromEntries(new URLSearchParams(query)));
    if (parsed.success && parsed.data.action === "new") {
      router.replace(getFormRoutePath(SCRAP_PATH, { from: parsed.data.from, mode: "new" }), {
        scroll: false,
      });
      return;
    }
    if (!parsed.success) {
      toast.add({ title: INVALID_LINK, type: "error" });
      router.replace(SCRAP_PATH, { scroll: false });
    }
  }, [query, router]);

  const pending = recording && isPending;
  const closeScrap = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) leaveTo(returnTo);
    },
    [leaveTo, returnTo]
  );
  const saveScrap = useCallback(
    async (input: SlabScrapInput) => {
      await onSave(input);
      leaveTo(returnTo);
    },
    [leaveTo, onSave, returnTo]
  );
  return (
    <>
      <WorkspaceContent view={pending ? "form" : "table"}>
        {pending ? (
          <div className="erp-preview-form mx-auto flex w-full max-w-6xl flex-col gap-6">
            <FormContextSkeleton />
          </div>
        ) : (
          <ScrapInventory loading={isPending} onScrap={openScrap} userId={userId} />
        )}
      </WorkspaceContent>
      <SlabScrapDialog
        backDismissible={false}
        onOpenChange={closeScrap}
        onSave={saveScrap}
        open={recording && !isPending}
      />
    </>
  );
}
