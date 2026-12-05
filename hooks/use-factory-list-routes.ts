"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { toast } from "@/components/ui/toast";
import { useRecordWorkspace } from "@/hooks/use-record-workspace";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";
import type { FactoryRecord, FactorySectionId } from "@/lib/factory/data";
import { formRecords } from "@/lib/factory/form-context";
import { canCreateRecord, canEditSection } from "@/lib/shell/access";
import { useFormDrafts } from "@/lib/stores/form-drafts";
import { takeSelectionHandoff } from "@/lib/stores/workspace-selection-handoff";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import { workspaceEntrySchema } from "@/lib/validations/workspace-entry";
import { getFormRoutePath } from "@/utils/form-route";

const INVALID_LINK = "This workspace link is invalid.";
const DRAFT_UNAVAILABLE = "The saved draft is no longer available.";

/** The form route that resumes a saved draft: its record's edit, or a create when it has none. */
function draftRoutePath(sectionPath: string, entry: FormDraftEntry, from?: string): string {
  return getFormRoutePath(
    sectionPath,
    entry.sourceId
      ? { draft: entry.id, from, id: entry.sourceId, mode: "edit" }
      : { draft: entry.id, from, mode: "new" }
  );
}

/**
 * The list half of a section whose forms are routes. The list shows its table and never a form:
 * create, edit and a draft's resume navigate to the section's form routes. A legacy
 * `?action=new|edit|resume` link is replaced by its route, keeping `from`.
 */
export function useFactoryListRoutes(section: FactorySectionId, sectionPath: string) {
  const router = useRouter();
  const navigate = useWorkspaceNavigation();
  const { resolved: roleResolved } = useRole();
  const workspace = useRecordWorkspace(section);
  const { role, selectedRecord, setDetailsOpen, setSelectedId } = workspace;
  const query = useSearchParams().toString();
  const draftsHydrated = useFormDrafts((state) => state.hasHydrated);

  // The row a form left selected is selected once, when this list mounts.
  useEffect(() => {
    const id = takeSelectionHandoff(section);
    if (id !== null) setSelectedId(id);
  }, [section, setSelectedId]);

  useEffect(() => {
    if (!new URLSearchParams(query).has("action")) return;
    const parsed = workspaceEntrySchema.safeParse(Object.fromEntries(new URLSearchParams(query)));
    if (!parsed.success) {
      toast.add({ title: INVALID_LINK, type: "error" });
      router.replace(sectionPath, { scroll: false });
      return;
    }
    const entry = parsed.data;
    if (entry.action === "new") {
      router.replace(getFormRoutePath(sectionPath, { from: entry.from, mode: "new" }), {
        scroll: false,
      });
    } else if (entry.action === "edit") {
      router.replace(
        getFormRoutePath(sectionPath, { from: entry.from, id: entry.id, mode: "edit" }),
        {
          scroll: false,
        }
      );
    } else if (entry.action === "resume" && draftsHydrated && roleResolved) {
      const draft = useFormDrafts.getState().entries.find((item) => item.id === entry.id);
      if (draft?.section === section && draft.role === role) {
        router.replace(draftRoutePath(sectionPath, draft, entry.from), { scroll: false });
      } else {
        toast.add({ title: DRAFT_UNAVAILABLE, type: "error" });
        router.replace(sectionPath, { scroll: false });
      }
    }
  }, [draftsHydrated, query, role, roleResolved, router, section, sectionPath]);

  const openForm = useCallback(() => {
    if (!canCreateRecord(role, section)) return;
    setDetailsOpen(false);
    setSelectedId(null);
    navigate(getFormRoutePath(sectionPath, { mode: "new" }));
  }, [navigate, role, section, sectionPath, setDetailsOpen, setSelectedId]);

  const openEdit = useCallback(
    (record: FactoryRecord) => {
      if (!canEditSection(role, section)) return;
      setDetailsOpen(false);
      navigate(getFormRoutePath(sectionPath, { id: record.id, mode: "edit" }));
    },
    [navigate, role, section, sectionPath, setDetailsOpen]
  );

  const editSelectedRecord = useCallback(
    () => (selectedRecord ? openEdit(selectedRecord) : undefined),
    [openEdit, selectedRecord]
  );

  const resumeDraft = useCallback(
    (entry: FormDraftEntry) => navigate(draftRoutePath(sectionPath, entry)),
    [navigate, sectionPath]
  );
  const noExit = useCallback(() => undefined, []);
  const draftRecords = useMemo(() => formRecords(), []);

  return {
    editSelectedRecord,
    openEdit,
    openForm,
    workspace: {
      ...workspace,
      draftKey: `${section}:table`,
      draftProps: {
        enabled: false,
        onExit: noExit,
        onResume: resumeDraft,
        records: draftRecords,
        section,
      },
      draftWorkspaceProps: { enabled: true, onResume: resumeDraft, section },
      view: "table" as const,
    },
  };
}
