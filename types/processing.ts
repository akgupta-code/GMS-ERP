import type { ProcessingStage } from "@/constants/consumables";
import type { PageSize } from "@/lib/factory/data";

/** One consumable line of a processing entry, with its frozen rate snapshot. */
export interface ProcessingLine {
  /** Frozen rate per sq. ft. as exact decimal text; null when the reader is not an admin. */
  appliedRate: string | null;
  consumableId: string;
  /** Consumable name, stored as the line's `item` value. */
  item: string;
  /** Stable id the form uses to match a saved line back to its rate snapshot. */
  lineKey: string;
  /** Processed area in sq. ft. as exact decimal text. */
  processedArea: string;
  unit: string;
}

export interface ProcessingScrapItem {
  /** Frozen slab area in sq. ft. as exact decimal text. */
  area: string;
  colour: string;
  /** Lot code; null until the lots module records allocations. */
  lotCode: string | null;
  quarry: string;
  /** Slab codes of the frozen cost recipients, in slab-serial order. */
  recipientCodes: string[];
  slabCode: string;
  /** The stage the donor had reached when it was scrapped. */
  stage: string;
}

/** The scrap ledger row recorded with a processing entry, when the entry scrapped anything. */
export interface ProcessingScrap {
  createdAt: string;
  createdByRole: "admin" | "employee";
  items: ProcessingScrapItem[];
  /** Raw `slab_scrap_entries.scrap_number`; callers format it as `SCR-n`. */
  number: number;
}

export interface ProcessingEntry {
  /** Σ applied rate × processed area as exact decimal text; null for non-admins. */
  cost: string | null;
  createdAt: string;
  id: string;
  lines: ProcessingLine[];
  notes: string;
  /** Server reference, `PRC-n`. */
  processingCode: string;
  processingLineId: string;
  processingLineName: string;
  processingNumber: number;
  scrap: ProcessingScrap | null;
  scrapAfterProcessing: boolean;
  /** Scrapped slab codes in ledger order. */
  scrappedCodes: string[];
  scrapReason: string;
  /** Selected slab codes in selection order. */
  slabCodes: string[];
  stage: ProcessingStage;
  /** Floating local date and time, `YYYY-MM-DDTHH:MM`, like a datetime-local input. */
  startedAt: string;
  updatedAt: string;
  version: number;
}

export interface ProcessingPage {
  entries: ProcessingEntry[];
  nextCursor: number | null;
}

/**
 * One row of the paged processing read. Every display cell the table shows besides the record's
 * own fields is computed by the server, so a page render never walks the entry's slabs or lines.
 */
export interface ProcessingTableRow {
  /** Distinct root block codes of the selection in first-seen order, the block grouping key. */
  blockCodes: string[];
  /** The reader is an administrator and nothing downstream uses the entry (the server's delete test). */
  canDelete: boolean;
  /** The first selected slab's colour in global slab order, else `Mixed granite`. */
  colourName: string;
  /** The `item: area unit` lines joined with `; `, as the summary cell prints them. */
  consumables: string;
  /** Selected slabs that were not scrapped by this entry. */
  goodCount: number;
  /** `PRC-n`, the record id the editor and the details sheet address. */
  id: string;
  machineName: string;
  /** Frozen processing cost in ₹; null when the reader is not an admin. */
  processingCost: string | null;
  processingId: string;
  processingNumber: number;
  /** Slabs this entry scrapped, as the outcome cell's secondary line. */
  scrappedCount: number;
  /** Slab codes of the selection, in entry order. */
  selectedCodes: string[];
  stage: string;
  /** Floating local start, `YYYY-MM-DDTHH:MM`, as the datetime-local input wrote it. */
  startedAt: string;
  /** The version a delete addresses. */
  version: number;
}

/** One page of the processing read: the rows and the count after every filter. */
export interface ProcessingTablePage {
  rows: ProcessingTableRow[];
  total: number;
}

export interface ProcessingTableParams {
  facets: {
    colour: string[];
    consumable: string[];
    hasScrap: string[];
    machine: string[];
    quarry: string[];
    stage: string[];
  };
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  to: string | null;
}

/**
 * One row of the processing form's paged piece picker: a piece with at least one slab waiting for
 * the picker's stage, ordered as the form's option list (`sawing_number desc`).
 */
export interface ProcessingCandidate {
  blockCode: string;
  /** Slabs of the piece this stage can process. */
  eligibleSlabs: number;
  pieceCode: string;
  sawingNumber: number;
}

/** What the piece picker needs to label a chosen piece its loaded pages may not hold. */
export type ProcessingCandidateOption = Pick<ProcessingCandidate, "pieceCode">;

/** The unfiltered options the processing filter sheet lists. */
export interface ProcessingFilterOptions {
  colours: string[];
  consumables: string[];
  /** The scrap outcomes present, `yes` or `no`. */
  hasScrap: string[];
  /** Processing line names. */
  machines: string[];
  quarries: string[];
  stages: string[];
}

export interface ProcessingCreated {
  processingCode: string;
  processingId: string;
  processingNumber: number;
  version: number;
}

export type ProcessingUpdated = ProcessingCreated;
