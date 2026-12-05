"use client";

import { useCallback } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSaveFactoryRecord } from "@/hooks/use-save-factory-record";
import type { FactorySectionId } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { canCreateRecord, canEditSection, prepareSectionDraft } from "@/lib/shell/access";
import type {
  FactoryEditRecord,
  FactoryEditSource,
  FactoryWriteIds,
} from "@/types/factory-edit-record";
import type { FactoryRecordSaveResult } from "@/types/factory-writes";
import { formDraftSourceSnapshot } from "@/utils/form-drafts";
import { pluralize } from "@/utils/pluralize";

export interface FactoryRecordSaveContext {
  ids?: FactoryWriteIds;
  requestId?: string;
}

/**
 * The edited row read again, so a save carries the version it expects and refuses one that moved
 * while the form was open, as the shared replay used to.
 */
export async function reloadSavedDraft(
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

/** The toast a saved record shows: a new purchase batch names its purchase and block count. */
export function factorySavedTitle(
  section: FactorySectionId,
  editingRecord: FactoryEditRecord | undefined,
  draft: FactoryDraft,
  result: FactoryRecordSaveResult
): string {
  const isPurchaseBatch = section === "blocks" && !editingRecord && Boolean(draft.purchaseId);
  return isPurchaseBatch
    ? `${formatFactoryCode(result.purchaseId ?? draft.id)} saved · ${pluralize(draft.lines.length, "block")}`
    : `${formatFactoryCode(result.selectedId ?? draft.id)} saved`;
}

/**
 * Checks the section's save permission, reloads the edited row, and writes the draft. Shared by the
 * in-page editor and the form routes; the caller decides what the saved record does next.
 */
export function useFactoryRecordSave(section: FactorySectionId, editSource: FactoryEditSource) {
  const { role } = useRole();
  const { save: saveRecords } = useSaveFactoryRecord();
  return useCallback(
    async (
      inputDraft: FactoryDraft,
      editingRecord: FactoryEditRecord | undefined,
      context?: FactoryRecordSaveContext
    ): Promise<{ draft: FactoryDraft; result: FactoryRecordSaveResult }> => {
      if (!(canEditSection(role, section) && (editingRecord || canCreateRecord(role, section)))) {
        throw new Error("You cannot save records in this workspace.");
      }
      const saved = await reloadSavedDraft(editSource, editingRecord, editingRecord?.draft);
      const draft = prepareSectionDraft(role, section, inputDraft, saved?.draft);
      const result = await saveRecords({
        draft,
        editingId: editingRecord?.reference ?? null,
        ...(context?.ids === undefined ? {} : { ids: context.ids }),
        requestId: context?.requestId ?? null,
        section,
        ...(saved?.target === undefined ? {} : { target: saved.target }),
      });
      return { draft, result };
    },
    [editSource, role, saveRecords, section]
  );
}
