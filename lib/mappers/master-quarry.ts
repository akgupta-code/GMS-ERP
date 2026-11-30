import {
  QUARRY_OPENING_BLOCK_NUMBER_KEY,
  QUARRY_OPENING_BLOCK_YEAR_KEY,
} from "@/constants/block-numbering";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { Quarry, QuarryInput } from "@/types/quarry";

/** Server quarry → the record shape the shared master UI edits. */
export function quarryToMasterRecord(quarry: Quarry): MasterRecord {
  return {
    allocatedYears: quarry.usage.allocatedYears,
    colourIds: quarry.colours.map((colour) => colour.id),
    colours: quarry.colours.map((colour) => colour.name),
    id: quarry.id,
    used: quarry.usage.used,
    usedColourIds: quarry.usage.colourIds,
    values: {
      [QUARRY_OPENING_BLOCK_NUMBER_KEY]:
        quarry.openingBlockNumber === null ? "" : String(quarry.openingBlockNumber),
      [QUARRY_OPENING_BLOCK_YEAR_KEY]:
        quarry.openingBlockYear === null ? "" : String(quarry.openingBlockYear),
      abbreviation: quarry.abbreviation,
      name: quarry.name,
    },
    version: quarry.version,
  };
}

const positiveIntegerPattern = /^\d+$/;

function parsePositiveInteger(value: string | undefined): number | null {
  const text = value?.trim() ?? "";
  return positiveIntegerPattern.test(text) ? Number(text) : null;
}

/**
 * The approved colour editor only tracks names. Existing names keep their ids so a
 * reorder or rename does not recreate rows; new names are inserted with a null id.
 */
export function masterRecordToQuarryInput(
  record: MasterRecord,
  original?: MasterRecord
): QuarryInput {
  const known = new Map(
    (original?.colours ?? []).flatMap((name, index) => {
      const id = original?.colourIds?.[index];
      return id ? [[name.trim().toLowerCase(), id] as const] : [];
    })
  );
  return {
    abbreviation: record.values.abbreviation,
    colours: (record.colours ?? []).map((name) => ({
      id: known.get(name.trim().toLowerCase()) ?? null,
      name,
    })),
    expectedVersion: original?.version ?? null,
    name: record.values.name,
    openingBlockNumber: parsePositiveInteger(record.values[QUARRY_OPENING_BLOCK_NUMBER_KEY]),
    openingBlockYear: parsePositiveInteger(record.values[QUARRY_OPENING_BLOCK_YEAR_KEY]),
  };
}
