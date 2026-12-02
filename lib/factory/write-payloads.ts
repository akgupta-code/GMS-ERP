import { createRecordId } from "@/lib/factory/create-record-id";
import { getDressingCuts, getRootBlockCode } from "@/lib/factory/dressing";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import type { ScrapRecordInput } from "@/lib/validations/scrap-input";
import type { FactoryWriteIds, FactoryWriteTarget } from "@/types/factory-edit-record";
import type { SlabScrapRecordInput } from "@/types/factory-writes";
import type { LotImage } from "@/types/lot-image";

/** A draft that never touched a field has no entry for it. */
export function draftText(values: Record<string, string>, key: string): string {
  return typeof values[key] === "string" ? values[key] : "";
}

/** The row a command writes to, as the server names it; a command without one cannot proceed. */
export function requireWriteTarget(
  target: FactoryWriteTarget | undefined,
  missing: string
): FactoryWriteTarget {
  if (!target) throw new Error(missing);
  return target;
}

/** The API input for one scrap command; a caller without a stable key starts a fresh one. */
export function scrapCommandInput({
  reason,
  requestId,
  selectedIds,
}: SlabScrapRecordInput): ScrapRecordInput {
  return { reason, requestId: requestId ?? createRecordId(), slabCodes: selectedIds };
}

function draftNotes(values: Record<string, string>): string {
  return draftText(values, "notes");
}

/** The draft's selected machines are ids already; the server resolves the rates itself. */
function dressingCuts(draft: FactoryDraft): { cutKey: string; machineId: string }[] {
  return getDressingCuts(draft).map((cut) => {
    if (!cut.values.machine) throw new Error("Select a dressing machine for every cut.");
    return { cutKey: cut.id, machineId: cut.values.machine };
  });
}

/**
 * A retained output keeps its code; a new row asks the server for the next number. A code starting with the root block prefix is an existing piece.
 */
function dressingLines(draft: FactoryDraft) {
  const { block } = draft.values;
  const prefix = `${getRootBlockCode(block)}/`;
  return draft.lines.map((line) => {
    const { height = "", length = "", width = "" } = line.values;
    return {
      code: line.id.startsWith(prefix) ? line.id : null,
      height,
      length,
      width,
    };
  });
}

/** The API payload shared by a dressing create and edit, without the version or request id. */
export function dressingSaveBase(draft: FactoryDraft, ids: FactoryWriteIds | undefined) {
  const { block, dressed } = draft.values;
  const producerId = draft.inputDressingId
    ? ids?.dressing?.find((entry) => entry.code === draft.inputDressingId)?.id
    : undefined;
  if (draft.inputDressingId && !producerId) {
    throw new Error("This dressing entry no longer exists. Reload and try again.");
  }
  return {
    cuts: dressingCuts(draft),
    dressedAt: dressed,
    lines: dressingLines(draft),
    notes: draftNotes(draft.values),
    ...(producerId === undefined
      ? { blockCode: block }
      : { dressingId: producerId, pieceCode: block }),
  };
}

/**
 * The API payload shared by a sawing create and edit. The draft holds the machine id; the server
 * resolves and freezes the rate itself.
 */
export function sawingSaveBase(draft: FactoryDraft) {
  const machineId = draft.values.machine;
  if (!machineId) throw new Error("Select a sawing machine.");
  const {
    count,
    cutAxis,
    in: sawedIn,
    kerf,
    length,
    out: sawedOut,
    piece,
    thickness,
    width,
  } = draft.values;
  const ranges = draft.sawingRanges?.map((range) => ({
    from: range.from,
    length: range.length,
    to: range.to,
    width: range.width,
  }));
  return {
    cutAxis,
    // Ranges carry the count and dimensions; a job without them uses the flat fields.
    ...(ranges && ranges.length > 0 ? { ranges } : { count, length, width }),
    kerf,
    machineId,
    notes: draftNotes(draft.values),
    pieceCode: piece,
    sawedIn,
    sawedOut,
    thickness,
  };
}

/**
 * The API payload shared by a processing create and edit. The draft holds the line id and every
 * consumable id; the server derives the processed area, freezes the rates and refuses a changed
 * scrap outcome.
 */
export function processingSaveBase(draft: FactoryDraft) {
  const processingLineId = draft.values.machine;
  if (!processingLineId) throw new Error("Select an available processing line.");
  return {
    lines: draft.lines.map((item) => {
      if (!item.values.item) throw new Error("Select an available consumable.");
      return { consumableId: item.values.item, lineKey: item.id };
    }),
    notes: draftNotes(draft.values),
    processingLineId,
    scrappedCodes: draft.scrappedIds ?? [],
    scrapReason: draft.scrapReason ?? "",
    slabCodes: draft.selectedIds,
    stage: draft.values.stage,
    startedAt: draft.values.started,
  };
}

/** A stored image travels as its path; its signed URL is for display and is never saved. */
function lotImagePayload(image: LotImage) {
  if (image.storagePath === undefined) {
    return { id: image.id, name: image.name, note: image.note, src: image.src };
  }
  return { id: image.id, name: image.name, note: image.note, storagePath: image.storagePath };
}

/**
 * The API payload shared by a lot create and edit. The server owns the reference, status,
 * admissions, image positions and every cost, so only the stored fields travel.
 */
export function lotSaveBase(draft: FactoryDraft) {
  return {
    images: (draft.lotImages ?? []).map(lotImagePayload),
    name: draftText(draft.values, "lotName"),
    notes: draftNotes(draft.values),
    quotedPrice: draft.values.quotedPrice,
    slabCodes: draft.selectedIds,
    stockedAt: draftText(draft.values, "stocked"),
  };
}
