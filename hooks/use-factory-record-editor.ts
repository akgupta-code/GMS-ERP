"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import { useMobileBackNavigation } from "@/hooks/use-mobile-back-navigation";
import { useRecordWorkspace } from "@/hooks/use-record-workspace";
import { useSaveFactoryRecord } from "@/hooks/use-save-factory-record";
import { useWorkspaceEntry } from "@/hooks/use-workspace-entry";
import { useWorkspaceReturn } from "@/hooks/use-workspace-navigation";
import type { FactoryRecord, FactorySectionId, RecordView } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { formRecords } from "@/lib/factory/form-context";
import { canCreateRecord, canEditSection, prepareSectionDraft } from "@/lib/shell/access";
import { useFormDrafts } from "@/lib/stores/form-drafts";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import type { WorkspaceEntry } from "@/lib/validations/workspace-entry";
import type { WorkspaceReturn } from "@/lib/workspace-return";
import type {
  FactoryEditRecord,
  FactoryEditSource,
  FactoryWriteIds,
} from "@/types/factory-edit-record";
import type { MembershipRole } from "@/types/membership";
import { formDraftResumeError, formDraftSourceSnapshot } from "@/utils/form-drafts";
import { pluralize } from "@/utils/pluralize";

interface FactoryEditor {
  /** The row's saved draft and write target; absent while a new record is drafted. */
  record?: FactoryEditRecord;
  recoveryId?: string;
  /** The page the entry that opened this form came from; save, cancel and back return there. */
  returnTo?: WorkspaceReturn;
}

interface FactoryRecordEditorOptions {
  /** The section's edit read. A section with no editor (sales) keeps the default: nothing loads. */
  editSource?: FactoryEditSource;
}

/**
 * A section with no editor of its own: a row never opens an edit, and a saved draft's source is
 * reported as gone because nothing can read it back.
 */
const NO_EDIT_SOURCE: FactoryEditSource = {
  load: () => Promise.resolve(null),
  resumeError: (entry) => Promise.resolve(formDraftResumeError(entry, formRecords())),
};

const EDIT_LOAD_FAILURE = "The record could not be loaded. Try again.";

/**
 * Whether the entry opens a form in this section, so the workspace can paint a shell in place of its
 * table until the entry is applied. A create needs the section's create permission; an edit needs
 * the section's edit permission; a resume needs the saved draft and the same role and section that
 * can edit here.
 */
function entryOpensForm(
  entry: WorkspaceEntry,
  role: MembershipRole,
  section: FactorySectionId
): boolean {
  if (entry.action === "new") return canCreateRecord(role, section);
  if (entry.action === "edit") return canEditSection(role, section);
  if (entry.action !== "resume" || !canEditSection(role, section)) return false;
  const draft = useFormDrafts.getState().entries.find((item) => item.id === entry.id);
  return draft?.section === section && draft.role === role;
}

/**
 * The edited row read again, so a save carries the version it expects and refuses one that moved
 * while the form was open, as the shared replay used to.
 */
async function reloadSavedDraft(
  editSource: FactoryEditSource,
  editingRecord: FactoryEditRecord | undefined,
  editingDraft: FactoryDraft | undefined
): Promise<FactoryEditRecord | null> {
  const saved = editingRecord
    ? await editSource.load(editingRecord.reference).catch(() => null)
    : null;
  const savedDraft = saved?.draft;
  if (
    editingDraft &&
    (!savedDraft || formDraftSourceSnapshot(savedDraft) !== formDraftSourceSnapshot(editingDraft))
  ) {
    throw new Error("This record changed while you were editing. Your draft has been kept.");
  }
  return saved;
}

// Shared factory editing behavior, instantiated independently by each route.
export function useFactoryRecordEditor(
  section: FactorySectionId,
  options: FactoryRecordEditorOptions = {}
) {
  const workspace = useRecordWorkspace(section);
  const { role, selectedId, setDetailsOpen, setSelectedId } = workspace;
  const editSource = options.editSource ?? NO_EDIT_SOURCE;
  const [editor, setEditor] = useState<FactoryEditor | null>(null);
  const editingRecord = editor?.record;
  const editingDraft = editingRecord?.draft;
  let view: RecordView = "table";
  if (editor && canEditSection(role, section)) view = editingDraft ? "edit" : "form";
  const leaveForm = useWorkspaceReturn();
  const formReturn = editor?.returnTo;
  const cancelForm = useCallback(() => {
    setEditor(null);
    if (formReturn) leaveForm(formReturn);
  }, [formReturn, leaveForm]);
  const startForm = useCallback(
    (returnTo?: WorkspaceReturn) => {
      if (!canCreateRecord(role, section)) return false;
      setDetailsOpen(false);
      setSelectedId(null);
      setEditor(returnTo ? { returnTo } : {});
      return true;
    },
    [role, section, setDetailsOpen, setSelectedId]
  );
  const openForm = useCallback(() => startForm(), [startForm]);
  // The row's Edit record and a route entry's edit both open a row through this one read.
  const openEditReference = useCallback(
    async (reference: string, returnTo?: WorkspaceReturn) => {
      if (!canEditSection(role, section)) return;
      let loaded: FactoryEditRecord | null;
      try {
        loaded = await editSource.load(reference);
      } catch {
        toast.add({ title: EDIT_LOAD_FAILURE, type: "error" });
        return;
      }
      if (!loaded?.canEdit) return;
      setSelectedId(reference);
      setDetailsOpen(false);
      setEditor({ record: loaded, ...(returnTo === undefined ? {} : { returnTo }) });
    },
    [editSource, role, section, setDetailsOpen, setSelectedId]
  );
  const openEdit = useCallback(
    (record: FactoryRecord) => openEditReference(record.id),
    [openEditReference]
  );
  const editSelectedRecord = useCallback(() => {
    const record = workspace.selectedRecord;
    return record ? openEdit(record) : undefined;
  }, [openEdit, workspace.selectedRecord]);
  const { save: saveRecords } = useSaveFactoryRecord();
  const saveOperation = useCallback(
    async (inputDraft: FactoryDraft, context?: { ids?: FactoryWriteIds; requestId?: string }) => {
      if (!(canEditSection(role, section) && (editingRecord || canCreateRecord(role, section)))) {
        throw new Error("You cannot save records in this workspace.");
      }
      const saved = await reloadSavedDraft(editSource, editingRecord, editingDraft);
      const draft = prepareSectionDraft(role, section, inputDraft, saved?.draft);
      const result = await saveRecords({
        draft,
        editingId: editingRecord?.reference ?? null,
        ...(context?.ids === undefined ? {} : { ids: context.ids }),
        requestId: context?.requestId ?? null,
        section,
        ...(saved?.target === undefined ? {} : { target: saved.target }),
      });
      const isPurchaseBatch = section === "blocks" && !editingRecord && Boolean(draft.purchaseId);
      setSelectedId(result.selectedId);
      setEditor(null);
      toast.add({
        title: isPurchaseBatch
          ? `${formatFactoryCode(result.purchaseId ?? draft.id)} saved · ${pluralize(draft.lines.length, "block")}`
          : `${formatFactoryCode(result.selectedId ?? draft.id)} saved`,
        type: "success",
      });
      if (formReturn) leaveForm(formReturn);
    },
    [
      editSource,
      editingDraft,
      editingRecord,
      formReturn,
      leaveForm,
      role,
      saveRecords,
      section,
      setSelectedId,
    ]
  );
  const resumeFormDraft = useCallback(
    async (entry: FormDraftEntry, returnTo?: WorkspaceReturn) => {
      if (entry.section !== section || entry.role !== role) return;
      let message: string | null;
      try {
        message = await editSource.resumeError(entry);
      } catch {
        message = EDIT_LOAD_FAILURE;
      }
      if (message) {
        toast.add({ title: message, type: "error" });
        return;
      }
      let record: FactoryEditRecord | null = null;
      if (entry.sourceId) {
        record = await editSource.load(entry.sourceId).catch(() => null);
        if (!record) {
          toast.add({
            title: "The original record is no longer editable. Your draft has been kept.",
            type: "error",
          });
          return;
        }
      }
      setSelectedId(entry.sourceId ?? null);
      setDetailsOpen(false);
      setEditor({
        recoveryId: entry.id,
        ...(record === null ? {} : { record }),
        ...(returnTo === undefined ? {} : { returnTo }),
      });
    },
    [editSource, role, section, setDetailsOpen, setSelectedId]
  );
  const syncRole = useEffectEvent((nextRole: typeof role) => {
    if (!canEditSection(nextRole, section) && editor) {
      setEditor(null);
      setDetailsOpen(false);
    }
  });
  useEffect(() => {
    syncRole(role);
  }, [role]);
  const { dismiss: dismissEntry, entry: routeEntry, returnTo: routeReturn } = useWorkspaceEntry();
  // The entry's form stands in for the table until the entry is applied: a create waits for the
  // master options its form lists, a resumed draft for its record and checks.
  const entryPending = routeEntry !== null && entryOpensForm(routeEntry, role, section);
  const handleEntry = useEffectEvent(
    async (pending: WorkspaceEntry, returnTo: WorkspaceReturn | null) => {
      const origin = returnTo ?? undefined;
      if (pending.action === "new") startForm(origin);
      else if (pending.action === "edit") await openEditReference(pending.id, origin);
      else if (pending.action === "resume") {
        const draft = useFormDrafts.getState().entries.find((item) => item.id === pending.id);
        if (draft) await resumeFormDraft(draft, origin);
        else toast.add({ title: "The saved draft is no longer available.", type: "error" });
      }
      // No page holds the whole list any more, so a details link has nothing to resolve itself from.
    }
  );
  const applyingEntry = useRef(false);
  useEffect(() => {
    // Records and master options load after the URL arrives, so an entry waits for them.
    if (!routeEntry || workspace.isLoading || applyingEntry.current) return;
    applyingEntry.current = true;
    const release = () => {
      applyingEntry.current = false;
      dismissEntry();
    };
    handleEntry(routeEntry, routeReturn).then(release, release);
  }, [dismissEntry, routeEntry, routeReturn, workspace.isLoading]);
  useMobileBackNavigation(view !== "table", cancelForm);
  // The draft provider only asks the edited row's own key back: a resumed edit's source check
  // reads that row, and a recovered new draft keeps its own reference.
  const draftRecords = useMemo(() => {
    if (editingRecord === undefined) return formRecords();
    return formRecords({
      [section]: [
        {
          date: "",
          id: editingRecord.reference,
          material: "",
          operation: editingRecord.draft,
          party: "",
          quantity: "",
          related: "",
        },
      ],
    });
  }, [editingRecord, section]);
  return {
    ...workspace,
    cancelForm,
    draftKey: `${section}:${view}:${selectedId}:${role}:${editor?.recoveryId}`,
    draftProps: {
      enabled: view !== "table",
      onExit: cancelForm,
      onResume: resumeFormDraft,
      records: draftRecords,
      recoveryId: editor?.recoveryId,
      section,
      sourceDraft: editingDraft,
    },
    draftWorkspaceProps: { enabled: view === "table", onResume: resumeFormDraft, section },
    editingDraft,
    editSelectedRecord,
    /** An entry that opens a form is still being applied; the table must not mount for it. */
    entryPending,
    formKey: `${section}:${view}:${selectedId}:${role}`,
    openEdit,
    openForm,
    resumeFormDraft,
    saveOperation,
    view,
  };
}
