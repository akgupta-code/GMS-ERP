import type { FactoryRecord } from "@/lib/factory/data";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { getSlabPieceCode } from "@/lib/factory/slab-quick-selection";
import type { ProcessingStart } from "@/types/production-reports";

const SLAB_CODE_PATTERN = /^(.+)-S\d+$/;

/** The piece a slab id names (`QAT13-40-26/1-S4` is piece `QAT13-40-26/1`), from the code alone. */
function slabPieceOf(id: string): string | null {
  return id.match(SLAB_CODE_PATTERN)?.[1] ?? null;
}

/** The rows of several reads with each slab once; the first group that carries a slab keeps it. */
export function mergeSlabRows(...groups: FactoryRecord[][]): FactoryRecord[] {
  const byId = new Map<string, FactoryRecord>();
  for (const rows of groups) {
    for (const row of rows) {
      if (!byId.has(row.id)) byId.set(row.id, row);
    }
  }
  return [...byId.values()];
}

/**
 * The pieces a draft or a processing shortcut names that the form's own read does not carry, so
 * the saved selection and its processed area are read before the draft starts.
 */
export function namedPieceRows(
  rows: FactoryRecord[] | undefined,
  selectionDraft: FactoryDraft | undefined,
  startingProcess: ProcessingStart | undefined
): string[] {
  const carried = new Set((rows ?? []).map(getSlabPieceCode));
  const named = new Set<string>();
  for (const id of selectionDraft?.selectedIds ?? startingProcess?.selectedIds ?? []) {
    const piece = slabPieceOf(id);
    if (piece !== null && !carried.has(piece)) named.add(piece);
  }
  return [...named];
}
