import type { ProcessingStage } from "@/constants/consumables";

/** One consumable line of the detail sheet, already reduced to what the sheet prints. */
export interface ProcessingDetailLine {
  /** Line cost in ₹ as the browser's double text; null when the reader is not an admin. */
  cost: string | null;
  /** Consumable name, stored as the line's `item` value. */
  item: string;
  /** Stable id the form uses to match a saved line back to its rate snapshot. */
  lineKey: string;
  /** Processed area in sq. ft. as exact decimal text. */
  processedArea: string;
  unit: string;
}

/**
 * One processing entry's sheet figures, computed by `get_processing_detail`: the entry's own
 * fields, its selection and outcome, its source sawing jobs, and its consumables.
 */
export interface ProcessingDetail {
  /** Selected slabs that were not scrapped by this entry. */
  goodCount: number;
  lines: ProcessingDetailLine[];
  /** The processing line's name, the sheet's "Processing line" row. */
  machineName: string;
  /** Σ applied rate × processed area in ₹ as double text; null when the reader is not an admin. */
  processingCost: string | null;
  processingNumber: number;
  /** Slabs this entry scrapped. */
  scrappedCount: number;
  /** Slab codes of the selection, in entry order. */
  selectedCodes: string[];
  /** `formatSlabUinList` of the selection: consecutive serials collapsed per piece. */
  slabUins: string;
  /** Distinct source sawing jobs, `SAW-n`, in global slab order. */
  sourceJobs: string[];
  stage: ProcessingStage;
  /** Floating local start, `YYYY-MM-DDTHH:MM`, as the datetime-local input wrote it. */
  startedAt: string;
}
