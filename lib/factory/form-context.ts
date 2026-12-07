import {
  QUARRY_OPENING_BLOCK_NUMBER_KEY,
  QUARRY_OPENING_BLOCK_YEAR_KEY,
} from "@/constants/block-numbering";
import type { FactorySectionId } from "@/lib/factory/data";
import {
  type FactoryDraft,
  type FactoryRecords,
  newFactoryDraftFromSeed,
} from "@/lib/factory/factory-operations";
import { getNextBlockCodeForQuarry } from "@/lib/masters/block-numbering";
import type { MasterData } from "@/lib/masters/master-data";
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

function perYearHighestSerial(
  context: FactoryFormContext,
  quarryId: string,
  marked: string
): number | undefined {
  const year = Number(marked.match(markedYearPattern)?.[1]);
  if (!Number.isInteger(year)) {
    return undefined;
  }
  return context.blockNumbering?.find(
    (entry) => (entry.quarryId === quarryId || entry.quarry === quarryId) && entry.year === year
  )?.highestSerial;
}

/**
 * The next block code from the context's per-quarry serials and quarry metadata, keyed by id. The
 * read carries every quarry's code and opening numbering, so the form needs no quarry list; the
 * rows it did read remain the fallback when a quarry is missing from the metadata.
 */
export function nextBlockCodeFromContext(
  context: FactoryFormContext,
  quarryId: string,
  marked: string,
  offset: number
): string {
  const quarry = context.quarries?.find((entry) => entry.quarryId === quarryId);
  if (!quarry) {
    return "";
  }
  const numbering = context.numberingRule ?? "per_year";
  // Under the quarry-wide rule the loaded blocks cannot show every issued serial, so no
  // prediction is better than one that may repeat a code.
  if (numbering === "per_quarry" && quarry.highestSerial === undefined) {
    return "";
  }
  const highestSerial =
    numbering === "per_quarry"
      ? quarry.highestSerial
      : perYearHighestSerial(context, quarryId, marked);
  return getNextBlockCodeForQuarry({
    abbreviation: quarry.abbreviation,
    highestSerial,
    marked,
    numbering,
    offset,
    records: context.records,
    values: {
      ...(quarry.openingNumber === null
        ? {}
        : { [QUARRY_OPENING_BLOCK_NUMBER_KEY]: quarry.openingNumber }),
      ...(quarry.openingYear === null
        ? {}
        : { [QUARRY_OPENING_BLOCK_YEAR_KEY]: String(quarry.openingYear) }),
      abbreviation: quarry.abbreviation,
    },
  });
}
