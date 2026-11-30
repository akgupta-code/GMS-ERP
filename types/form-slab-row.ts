import type { Slab } from "@/types/sawing";

/**
 * One slab row of a form-context read: a `list_sawing` slab plus the job fields
 * `mapFactoryRecords` needs to build the record, so a form that read only its candidates gets
 * the rows the list read produced. Costs are null for a member who does not see money.
 */
export interface FormSlabRow extends Slab {
  colourName: string;
  cutAxis: "width" | "height";
  pieceCode: string;
  quarryName: string;
  /** Job OUT date, `YYYY-MM-DD`, the record's `date`. */
  sawedOut: string;
  sawingNumber: number;
}

/** One consumable line of the edited processing entry. */
export interface FormProcessingLineRow {
  /** Frozen rate per sq. ft.; null for a member who does not see money. */
  appliedRate: string | null;
  item: string;
  lineKey: string;
  processedArea: string;
  unit: string;
}

/**
 * The edited processing entry's saved row, as `list_processing` and `mapFactoryRecords` build it,
 * so the edit path's local checks read the stored `scrapAfterProcessing` and `scrappedIds`.
 */
export interface FormProcessingEntryRow {
  lines: FormProcessingLineRow[];
  machineName: string;
  material: string;
  notes: string;
  /** The entry's server row, the uuid an update addresses. */
  processingId: string;
  processingNumber: number;
  scrapAfterProcessing: boolean;
  scrappedCodes: string[];
  scrapReason: string;
  slabCodes: string[];
  stage: string;
  startedAt: string;
  /** The version the update must expect. */
  version: number;
}
