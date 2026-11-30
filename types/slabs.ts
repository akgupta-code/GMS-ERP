import type { PageSize } from "@/lib/factory/data";

/**
 * One row of the paged slab register read. The server resolves the lot member, the processing
 * stage and the `Reserved` override, so the page render never walks the lots or bookings.
 */
export interface SlabTableRow {
  /** The job colour. */
  colourName: string;
  /** Accumulated cost in ₹ as exact decimal text; null when the reader is not an admin. */
  cost: string | null;
  /** The job's OUT date (`Created on`), `YYYY-MM-DD`. */
  createdOn: string;
  /** Slab height in inches, exact decimal text (the record's second dimension). */
  height: string;
  /** The slab code the row actions address. */
  id: string;
  /** The sawing job reference, `SAW-n`. */
  jobCode: string;
  /** Slab length in inches, exact decimal text. */
  length: string;
  /** `LOT-n` while the slab belongs to a lot; null otherwise. */
  lotCode: string | null;
  /** The dressed piece the slab was sawn from. */
  pieceCode: string;
  /** The source quarry. */
  quarryName: string;
  /** True while an active booking holds the slab: the `Reserved` status's own condition. */
  reserved: boolean;
  /** The furthest processing stage, `Sawn` when none ran. */
  stage: string;
  /** `In lot`, `Reserved` (an active booking holds it), `Processing`, `Sold` or `Scrapped`. */
  status: string;
}

/** The statuses `get_slab_detail` derives; a booking's hold does not change this read. */
export type SlabDetailStatus = "In lot" | "Reserved" | "Processing" | "Sold" | "Scrapped";

/**
 * One slab's details sheet, computed by `get_slab_detail`. Measurements are shortest round-trip
 * text of the browser's own doubles, so the existing formatters print the same digits; the cost is
 * null for an employee.
 */
export interface SlabDetail {
  /** Length × height ÷ 144, in sq. ft., double text. */
  area: string;
  /** Accumulated cost in ₹, double text; null for an employee. */
  cost: string | null;
  /** `fullFace − volume` in m³, double text. */
  dimensionalWastage: string;
  /** The source piece's face volume for this thickness, in m³, double text. */
  fullFaceVolume: string;
  /** Slab height in inches, exact decimal text, with any override applied. */
  height: string;
  /** The slab code, `<piece code>-S<serial>`. */
  id: string;
  /** Slab length in inches, exact decimal text, with any override applied. */
  length: string;
  notes: string;
  /** The dressed piece the slab was sawn from. */
  piece: string;
  quarry: string;
  /** The source piece's second face dimension in inches, double text. */
  sourceHeightIn: string;
  /** The source piece's length in inches, double text. */
  sourceLengthIn: string;
  status: SlabDetailStatus;
  /** Slab thickness in millimetres, exact decimal text, with any override applied. */
  thickness: string;
  /** Slab volume in m³, double text. */
  volume: string;
}

/** One page of the slab register: the rows and the count after every filter. */
export interface SlabTablePage {
  rows: SlabTableRow[];
  total: number;
}

export interface SlabTableParams {
  facets: {
    colour: string[];
    quarry: string[];
    stage: string[];
    /** The status tab, empty for `all`. */
    status: string[];
  };
  from: string | null;
  /** Each bound is a decimal string, empty when the filter is off. */
  heightMax: string;
  heightMin: string;
  lengthMax: string;
  lengthMin: string;
  page: number;
  pageSize: PageSize;
  q: string;
  to: string | null;
}

export interface SlabFilterOptions {
  colours: string[];
  quarries: string[];
  stages: string[];
}
