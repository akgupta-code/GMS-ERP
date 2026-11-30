import type { FactorySectionId } from "@/lib/factory/data";
import {
  type FactoryDraft,
  type FactoryRecords,
  getNextBlockCode,
  newFactoryDraftFromSeed,
} from "@/lib/factory/factory-operations";
import type { MasterData } from "@/lib/masters/master-data";
import { getMasterLabel } from "@/lib/masters/master-data";
import type { FactoryFormContext, FactoryFormContextInput } from "@/types/factory-form-context";

const markedYearPattern = /^(\d{4})-/;

/** Every list the form left out is empty, so the pure helpers never see a missing section. */
export function formRecords(rows: Partial<FactoryRecords> = {}): FactoryRecords {
  return {
    blocks: rows.blocks ?? [],
    bookings: rows.bookings ?? [],
    lots: rows.lots ?? [],
    pieces: rows.pieces ?? [],
    processing: rows.processing ?? [],
    receiving: rows.receiving ?? [],
    sales: rows.sales ?? [],
    sawing: rows.sawing ?? [],
    scrap: rows.scrap ?? [],
    slabs: rows.slabs ?? [],
  };
}

/** The context a form fills from its one or two small reads. */
export function createFactoryFormContext(input: FactoryFormContextInput = {}): FactoryFormContext {
  const { records, ...rest } = input;
  return { ...rest, records: formRecords(records) };
}

/** The sections a lot form merges from its bounded reads; bookings and scrap never travel. */
const LOT_MERGED_SECTIONS = [
  "blocks",
  "lots",
  "pieces",
  "processing",
  "receiving",
  "sawing",
  "slabs",
] as const;

/**
 * The lot form's records from its bounded reads, merged by id: the edited lot's own rows first,
 * then each piece the form loaded. A later read of the same row replaces the earlier one, so a
 * piece's whole slab set replaces the members-only job row the context carried.
 */
export function mergeLotRecords(...parts: (Partial<FactoryRecords> | undefined)[]): FactoryRecords {
  const merged = formRecords();
  for (const section of LOT_MERGED_SECTIONS) {
    const byId = new Map(merged[section].map((record) => [record.id, record] as const));
    for (const part of parts) {
      for (const record of part?.[section] ?? []) {
        byId.set(record.id, record);
      }
    }
    merged[section] = [...byId.values()];
  }
  return merged;
}

/** A new draft numbered from the form's context instead of the whole history. */
export function newFactoryDraftFromContext(
  section: FactorySectionId,
  context: FactoryFormContext,
  master: MasterData
): FactoryDraft {
  return newFactoryDraftFromSeed(section, context.records, master, {
    reference: context.nextReference,
    values: context.nextValues,
  });
}

/**
 * The next block code from the context's per-quarry serials, which the read keys by quarry name.
 * Falls back to the rows the form did read, exactly as `getNextBlockCode` does over the whole set.
 */
export function nextBlockCodeFromContext(
  context: FactoryFormContext,
  quarryId: string,
  marked: string,
  offset: number,
  master: MasterData
): string {
  const quarryName = getMasterLabel("quarries", quarryId, master);
  const year = Number(marked.match(markedYearPattern)?.[1]);
  const highestSerial = Number.isInteger(year)
    ? context.blockNumbering?.find((entry) => entry.quarry === quarryName && entry.year === year)
        ?.highestSerial
    : undefined;
  return getNextBlockCode(quarryId, marked, context.records, offset, master, highestSerial);
}
