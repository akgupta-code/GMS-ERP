import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";

const slabCodePattern = /^(.*)-S(\d+)$/;
const serialRangePattern = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/;
const serialSeparatorPattern = /\s*(?:,|;|\+|\band\b)\s*/i;

interface SerialRange {
  end: number;
  start: number;
}

export function getSlabPieceCode(slab: FactoryRecord): string {
  return slab.operation?.values.piece || slab.id.match(slabCodePattern)?.[1] || "";
}

export function getSlabSerial(id: string): number | null {
  const match = id.match(slabCodePattern);
  return match ? Number(match[2]) : null;
}

function mergeSerialRanges(ranges: SerialRange[]): SerialRange[] {
  const merged: SerialRange[] = [];
  for (const range of ranges.toSorted((a, b) => a.start - b.start)) {
    const previous = merged.at(-1);
    if (previous && range.start <= previous.end + 1) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

export function formatSlabSerials(ids: string[]): string {
  const serials = ids.map(getSlabSerial).filter((serial) => serial !== null);
  const ranges = mergeSerialRanges(serials.map((serial) => ({ end: serial, start: serial })));
  const labels = ranges.map(({ start, end }) =>
    start === end ? String(start) : `${start}–${end}`
  );
  return [...labels, ...ids.filter((id) => getSlabSerial(id) === null)].join(", ");
}

export function getSlabPieceOptions(slabs: FactoryRecord[]) {
  const pieces = new Set<string>();
  for (const slab of slabs) {
    const piece = getSlabPieceCode(slab);
    if (piece) {
      pieces.add(piece);
    }
  }
  return [...pieces].map((value) => ({
    label: formatFactoryCode(value),
    value,
  }));
}

function parseSerialRanges(expression: string): SerialRange[] {
  const ranges: SerialRange[] = [];
  for (const token of expression.trim().split(serialSeparatorPattern)) {
    const match = token.trim().match(serialRangePattern);
    if (!match) {
      throw new Error("Use serial numbers or ranges, for example: 1-26, 28, 30-32.");
    }
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (!(Number.isSafeInteger(start) && Number.isSafeInteger(end)) || start < 1 || end < start) {
      throw new Error(
        "Serials must be positive whole numbers, with ranges ordered from low to high."
      );
    }
    ranges.push({ end, start });
  }
  return ranges;
}

function getSlabQuickSelection(
  candidates: FactoryRecord[],
  pieceCode: string | null,
  expression: string
): { error: string | null; ids: string[] } {
  if (!pieceCode) {
    return { error: null, ids: [] };
  }
  try {
    const ranges = expression.trim() ? parseSerialRanges(expression) : [];
    const matches = candidates.filter((slab) => {
      if (getSlabPieceCode(slab) !== pieceCode) {
        return false;
      }
      if (ranges.length === 0) {
        return true;
      }
      const serial = Number(slab.id.match(slabCodePattern)?.[2]);
      return ranges.some((range) => serial >= range.start && serial <= range.end);
    });
    return { error: null, ids: [...new Set(matches.map((slab) => slab.id))] };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Enter valid slab serials.",
      ids: [],
    };
  }
}

export function addSlabSelection(selectedIds: string[], additions: string[]): string[] {
  return [...new Set([...selectedIds, ...additions])];
}

export function getSlabSelectionPreview(
  candidates: FactoryRecord[],
  slabs: FactoryRecord[],
  piece: string | null,
  expression: string
) {
  const selection = getSlabQuickSelection(candidates, piece, expression);
  const existing = getSlabQuickSelection(slabs, piece, expression);
  let requested = existing.ids.length;
  if (piece && expression.trim() && !selection.error) {
    requested = mergeSerialRanges(parseSerialRanges(expression)).reduce(
      (count, range) => count + range.end - range.start + 1,
      0
    );
  }
  const eligible = new Set(selection.ids);
  return {
    ...selection,
    error: Number.isSafeInteger(requested)
      ? selection.error
      : "This range is too large. Enter a smaller range.",
    missing: Math.max(0, requested - existing.ids.length),
    unavailableIds: existing.ids.filter((id) => !eligible.has(id)),
  };
}
