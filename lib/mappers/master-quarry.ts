import {
  QUARRY_OPENING_BLOCK_NUMBER_KEY,
  QUARRY_OPENING_BLOCK_YEAR_KEY,
} from "@/constants/block-numbering";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { Quarry, QuarryInput } from "@/types/quarry";

/** Server quarry → the record shape the shared master UI edits. */
export function quarryToMasterRecord(quarry: Quarry): MasterRecord {
  return {
    colourIds: quarry.colours.map((colour) => colour.id),
    colours: quarry.colours.map((colour) => colour.name),
    id: quarry.id,
    values: {
      [QUARRY_OPENING_BLOCK_NUMBER_KEY]:
        quarry.openingBlockNumber === null ? "" : String(quarry.openingBlockNumber),
      [QUARRY_OPENING_BLOCK_YEAR_KEY]:
        quarry.openingBlockYear === null ? "" : String(quarry.openingBlockYear),
      abbreviation: quarry.abbreviation,
      name: quarry.name,
    },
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
  existing: Quarry | undefined
): QuarryInput {
  const known = new Map(
    (existing?.colours ?? []).map((colour) => [colour.name.trim().toLowerCase(), colour.id])
  );
  return {
    abbreviation: record.values.abbreviation,
    colours: (record.colours ?? []).map((name) => ({
      id: known.get(name.trim().toLowerCase()) ?? null,
      name,
    })),
    expectedVersion: existing?.version ?? null,
    name: record.values.name,
    openingBlockNumber: parsePositiveInteger(record.values[QUARRY_OPENING_BLOCK_NUMBER_KEY]),
    openingBlockYear: parsePositiveInteger(record.values[QUARRY_OPENING_BLOCK_YEAR_KEY]),
  };
}
