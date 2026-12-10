/** One row of the lot sheet's "Slabs by dimensions" table. */
export interface LotDetailDimension {
  /** Members in the group that are neither sold nor reserved. */
  available: number;
  /** Non-scrapped members in the group. */
  count: number;
  /** Rounded height in inches as exact decimal text; null when the slab is not measured. */
  height: string | null;
  /** Rounded length in inches as exact decimal text; null when the slab is not measured. */
  length: string | null;
}

/** The per-stage production cost totals in ₹, as the browser's double text. */
export interface LotDetailStages {
  curing: string;
  dressing: string;
  grinding: string;
  polishing: string;
  power: string;
  purchase: string;
  sawing: string;
  scrap: string;
  transport: string;
}

import type { LotAdmission } from "@/types/lots";

/**
 * One lot's sheet figures, computed by `get_lot_detail`: the member counts and area, the
 * dimension breakdown, the remaining stock, and — for an administrator — the production cost
 * with its reconciled stage breakdown.
 */
export interface LotDetail {
  /** The members' frozen admissions, in membership order, so the sheet prices contractors. */
  admissions: LotAdmission[];
  /** Σ non-scrapped member area in sq. ft. as double text. */
  area: string;
  availableSlabs: number;
  /** Σ member cost ÷ area in ₹ as double text; null when the reader is not an admin. */
  averageCost: string | null;
  /** True when the stage breakdown reconciles with the stored slab costs to within a paisa. */
  breakdownAvailable: boolean;
  dimensions: LotDetailDimension[];
  lotNumber: number;
  /** Non-scrapped members a transfer can move, the count `getMovableLotSlabs` gates. */
  movableCount: number;
  name: string;
  /** The lot's own notes, the same text the lot table row carries. */
  notes: string;
  /** Σ non-scrapped member cost in ₹ as double text; null when the reader is not an admin. */
  productionCost: string | null;
  /** Reference rate per sq. ft. as exact decimal text; null when unset. */
  quotedPrice: string | null;
  /** Σ unsold member area in sq. ft. as double text; null when the reader is not an admin. */
  remainingArea: string | null;
  /** Unsold, unscrapped member count; null when the reader is not an admin. */
  remainingCount: number | null;
  reservedSlabs: number;
  /** `formatSlabUinList` of the members in membership order. */
  slabUins: string;
  sourceQuarry: string;
  /** Per-stage totals; null unless the reader is an admin and the breakdown reconciles. */
  stages: LotDetailStages | null;
  /** Floating local stockyard date and time, `YYYY-MM-DDTHH:MM`. */
  stockedAt: string;
  totalSlabs: number;
}
