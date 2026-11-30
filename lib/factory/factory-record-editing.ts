import { migrateBlockMeasurements } from "@/lib/factory/block-measurements";
import type { FactoryRecord, FactorySectionId } from "@/lib/factory/data";
import { migrateDressingRecords } from "@/lib/factory/dressing-migration";
import { type FactoryDraft, validateFactoryDraftLocal } from "@/lib/factory/factory-operations";
import { withSawingRangeValues } from "@/lib/factory/sawing";
import { migrateScrapRecords } from "@/lib/factory/scrap-migration";
import {
  getSawingCutAxis,
  migrateSlabDraft,
  migrateSlabMeasurements,
} from "@/lib/factory/slab-dimensions";
import type { MasterData } from "@/lib/masters/master-data";
import type { FactoryFormContext } from "@/types/factory-form-context";
import { toExactFraction } from "@/utils/exact-decimal";

/**
 * True when a saved slab dimension really changes. SQL compares the parsed `numeric` values, so the
 * comparison is exact here too: a re-stated value such as `9.0` for `9` is not a change.
 */
function slabMeasurementChanged(draft: FactoryDraft, existing: FactoryRecord): boolean {
  const previous = existing.operation?.values ?? {};
  const sameValue = (left: string | undefined, right: string | undefined) => {
    const next = toExactFraction(left);
    const stored = toExactFraction(right);
    return next && stored
      ? next.numerator * stored.denominator === stored.numerator * next.denominator
      : left === right;
  };
  return (["length", "width", "thickness"] as const).some(
    (key) => !sameValue(draft.values[key], previous[key])
  );
}

function validateScrapRecordEdit(
  section: FactorySectionId,
  draft: FactoryDraft,
  existing: FactoryRecord
): void {
  if (section === "sales" && existing.operation?.values.booking) {
    throw new Error(
      "Dispatched sales are final and cannot be edited. Loading changes must be approved before dispatch."
    );
  }
  if (section === "slabs" && existing.status === "Scrapped") {
    throw new Error("Scrapped slab measurements cannot be changed.");
  }
  if (
    section === "slabs" &&
    existing.status === "Sold" &&
    slabMeasurementChanged(draft, existing)
  ) {
    throw new Error("Sold slab measurements cannot be changed.");
  }
  if (
    section === "processing" &&
    JSON.stringify(draft.scrappedIds ?? []) !==
      JSON.stringify(existing.operation?.scrappedIds ?? [])
  ) {
    throw new Error("Saved scrap outcomes cannot be edited; they remain in processing history.");
  }
}

// An edit keeps the saved job's costing policy; the migrations that normalize legacy rows replay
// the whole history and are the server's.
function restoreEditingDraftLocal(
  section: FactorySectionId,
  draft: FactoryDraft,
  existing: FactoryDraft | undefined
): FactoryDraft {
  if (section === "sawing" || section === "slabs") return migrateSlabDraft(draft);
  return section === "processing" && existing
    ? { ...draft, scrapAfterProcessing: existing.scrapAfterProcessing }
    : draft;
}

function validateRecordEditLocal(
  section: FactorySectionId,
  draft: FactoryDraft,
  context: FactoryFormContext,
  editingId: string,
  master: MasterData
): void {
  if (draft.id !== editingId) {
    throw new Error("The record reference cannot be changed while editing.");
  }
  // The same legacy-row migrations the server replays, over the rows this form read.
  const records = migrateScrapRecords(
    migrateSlabMeasurements(
      migrateDressingRecords(migrateBlockMeasurements(context.records), master)
    )
  );
  const existing = records[section].find((record) => record.id === editingId);
  let restored = restoreEditingDraftLocal(section, draft, existing?.operation);
  if (section === "sawing") {
    restored = withSawingRangeValues(restored);
  }
  if (existing) {
    validateScrapRecordEdit(section, restored, existing);
    if (existing.operation && restored.purchaseId !== existing.operation.purchaseId) {
      throw new Error("A block's purchase batch cannot be changed while editing.");
    }
    if (
      section === "sawing" &&
      existing.operation &&
      getSawingCutAxis(restored.values) !== getSawingCutAxis(existing.operation.values)
    ) {
      throw new Error("A saved sawing cutting direction cannot be changed.");
    }
  }
  const migratedContext: FactoryFormContext = { ...context, records };
  const message = validateFactoryDraftLocal(
    section,
    restored,
    migratedContext,
    master,
    "entry",
    editingId
  );
  if (message) {
    throw new Error(message);
  }
}

/**
 * The edit path's form-local checks: the locks on the edited record's own saved draft, then the
 * draft-only rules above. A reference another piece, sawing job, slab or processing entry would
 * have to confirm is the server's (`assert_dressing_history` and the write guards); they raise
 * the same messages.
 *
 * The edited record must be in `context.records[section]`, including its `status`, so the locks
 * on a sold or scrapped slab fire before sending.
 */
export function validateFactoryRecordEditLocal(
  section: FactorySectionId,
  draft: FactoryDraft,
  context: FactoryFormContext,
  editingId: string,
  master: MasterData
): string | null {
  try {
    validateRecordEditLocal(section, draft, context, editingId, master);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Unable to update this record.";
  }
}
