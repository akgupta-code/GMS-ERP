"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useRole } from "@/components/providers/role-provider";
import { toast } from "@/components/ui/toast";
import {
  type FactoryRecordSaveContext,
  factorySavedTitle,
  useFactoryRecordSave,
} from "@/hooks/use-factory-record-save";
import { useFormRouteExit } from "@/hooks/use-form-route-exit";
import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { formRecords } from "@/lib/factory/form-context";
import { canCreateRecord, canEditSection } from "@/lib/shell/access";
import { useFormDrafts } from "@/lib/stores/form-drafts";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import { type FormRouteSearch, parseFormRouteSearch } from "@/lib/validations/form-route";
import type { FactoryEditRecord, FactoryEditSource } from "@/types/factory-edit-record";
import type { MembershipRole } from "@/types/membership";
import { getFormRoutePath } from "@/utils/form-route";

const EDIT_LOAD_FAILURE = "The record could not be loaded. Try again.";
const DRAFT_UNAVAILABLE = "The saved draft is no longer available.";
const ORIGINAL_GONE = "The original record is no longer editable. Your draft has been kept.";

interface FactoryFormPageOptions {
  editSource: FactoryEditSource;
  mode: "new" | "edit";
  /** The edited row's reference, from the edit route. Absent on the create route. */
  reference?: string;
  section: FactorySectionId;
  /** The section's path: its list is that path, and its create and edit routes sit below it. */
  sectionPath: string;
}

interface FormEditor {
  record?: FactoryEditRecord;
  recoveryId?: string;
}

/** The route's own target: the row it edits, if any, and the caller the checks run for. */
interface FormTarget {
  editSource: FactoryEditSource;
  /** The row the edit route names; absent on the create route. */
  id?: string;
  role: MembershipRole;
  section: FactorySectionId;
}

/** The editor a saved draft resumes into, or null after the reason has been reported. */
async function resumeEditor(draftId: string, target: FormTarget): Promise<FormEditor | null> {
  const entry = useFormDrafts.getState().entries.find((item) => item.id === draftId);
  if (
    !entry ||
    entry.section !== target.section ||
    entry.role !== target.role ||
    entry.sourceId !== target.id
  ) {
    toast.add({ title: DRAFT_UNAVAILABLE, type: "error" });
    return null;
  }
  let message: string | null;
  try {
    message = await target.editSource.resumeError(entry);
  } catch {
    message = EDIT_LOAD_FAILURE;
  }
  if (message) {
    toast.add({ title: message, type: "error" });
    return null;
  }
  if (!entry.sourceId) return { recoveryId: entry.id };
  const record = await target.editSource.load(entry.sourceId).catch(() => null);
  if (!record) {
    toast.add({ title: ORIGINAL_GONE, type: "error" });
    return null;
  }
  return { record, recoveryId: entry.id };
}

/** The editor for the row an edit route names, or null when it cannot be edited. */
async function loadEditor(id: string, editSource: FactoryEditSource): Promise<FormEditor | null> {
  let loaded: FactoryEditRecord | null;
  try {
    loaded = await editSource.load(id);
  } catch {
    toast.add({ title: EDIT_LOAD_FAILURE, type: "error" });
    return null;
  }
  return loaded?.canEdit ? { record: loaded } : null;
}

/** What a form route renders its form from. */
export type FactoryFormPage = ReturnType<typeof useFactoryFormPage>;

/**
 * The form-page half of the factory editor, for a create or edit route. The route opens its own
 * form: it checks the section's permission, reads the saved draft or the edited row, saves, and
 * leaves for the page its `from` names or for the section list. A refused or missing record goes to
 * the list without a message, as the list's own edit did.
 */
export function useFactoryFormPage({
  editSource,
  mode,
  reference,
  section,
  sectionPath,
}: FactoryFormPageOptions) {
  const router = useRouter();
  const query = useSearchParams().toString();
  const search: FormRouteSearch = useMemo(() => parseFormRouteSearch(mode, query), [mode, query]);
  const { resolved: roleResolved, role } = useRole();
  const draftsHydrated = useFormDrafts((state) => state.hasHydrated);
  const { leaveBack, leaveTo, refuse, returnTo } = useFormRouteExit({
    from: search.from,
    listPath: sectionPath,
    query,
    section,
  });

  const [editor, setEditor] = useState<FormEditor | null>(null);
  const startedFor = useRef<string | null>(null);
  // Opens the form for this route's params, reading the latest role, drafts and record each time.
  const openRoute = useEffectEvent(async () => {
    const id = mode === "edit" ? reference : undefined;
    const allowed = mode === "new" ? canCreateRecord(role, section) : canEditSection(role, section);
    if (!allowed || (mode === "edit" && id === undefined)) {
      refuse();
      return;
    }
    const target: FormTarget = { editSource, role, section, ...(id === undefined ? {} : { id }) };
    let next: FormEditor | null;
    if (search.draft !== undefined) next = await resumeEditor(search.draft, target);
    else if (id === undefined) next = {};
    else next = await loadEditor(id, editSource);
    if (next) setEditor(next);
    else refuse();
  });
  useEffect(() => {
    // The draft's own read waits for the drafts store, so a resume never checks an empty list.
    if (!roleResolved || (search.draft !== undefined && !draftsHydrated)) return;
    if (startedFor.current === query) return;
    startedFor.current = query;
    setEditor(null);
    openRoute();
  }, [draftsHydrated, query, roleResolved, search.draft]);

  const editingRecord = editor?.record;
  const editingReference = editingRecord?.reference;
  const editingDraft = editingRecord?.draft;
  const saveFactoryRecord = useFactoryRecordSave(section, editSource);
  const saveOperation = useCallback(
    async (inputDraft: FactoryDraft, context?: FactoryRecordSaveContext) => {
      const { draft, result } = await saveFactoryRecord(inputDraft, editingRecord, context);
      toast.add({
        title: factorySavedTitle(section, editingRecord, draft, result),
        type: "success",
      });
      leaveTo(returnTo, result.selectedId);
    },
    [editingRecord, leaveTo, returnTo, saveFactoryRecord, section]
  );
  const cancel = useCallback(
    () => leaveTo(returnTo, editingReference),
    [editingReference, leaveTo, returnTo]
  );
  // A draft's Resume on this form moves the route to that draft, keeping the return page.
  const resumeOther = useCallback(
    (entry: FormDraftEntry) => {
      const href = getFormRoutePath(
        sectionPath,
        entry.sourceId
          ? { draft: entry.id, from: search.from, id: entry.sourceId, mode: "edit" }
          : { draft: entry.id, from: search.from, mode: "new" }
      );
      leaveBack(() => router.replace(href, { scroll: false }));
    },
    [leaveBack, router, search.from, sectionPath]
  );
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
  const ready = editor !== null;
  const resumes = search.draft !== undefined;
  // A plain create is settled from its first paint, so its draft provider never remounts when the
  // editor lands; only an edit or a resumed draft keys on the editor.
  const settled = ready || (mode === "new" && !resumes);
  return {
    cancel,
    draftKey: `${section}:${settled ? "form" : "loading"}:${reference ?? ""}:${role}:${editor?.recoveryId ?? ""}`,
    draftProps: {
      enabled: true,
      onExit: cancel,
      onResume: resumeOther,
      records: draftRecords,
      recoveryId: editor?.recoveryId,
      section,
      sourceDraft: editingDraft,
    },
    draftWorkspaceProps: { enabled: false, onResume: resumeOther, section },
    /** True for an edit route, even before its record lands, so the form reads as an edit. */
    editing: mode === "edit",
    editingDraft,
    formKey: `${section}:form:${reference ?? ""}:${role}`,
    ready,
    /** True when the route resumes a saved draft, which waits for its data like an edit. */
    resumes,
    saveOperation,
  };
}
