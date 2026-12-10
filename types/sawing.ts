import type { PageSize } from "@/lib/factory/data";
import type { FactoryFormContextInput } from "@/types/factory-form-context";

/** One output-dimension range: slabs `from`..`to` share these dimensions. */
export interface SawingRange {
  /** First serial covered by the range, as exact integer text. */
  from: string;
  /** Exact decimal text, inches. */
  length: string;
  /** Last serial covered by the range, as exact integer text. */
  to: string;
  /** Slab height (the second face dimension), exact decimal text, inches. */
  width: string;
}

export interface Slab {
  /** Derived cost before absorbed scrap (sawing share plus processing shares); null for non-admins. */
  baseCost: string | null;
  /** Slab code, `<dressed piece code>-S<serial>`. */
  code: string;
  /** Derived cost as exact decimal text; null when the reader is not an admin. */
  cost: string | null;
  /** Slab height in inches, exact decimal text, with any override applied. */
  height: string;
  /** True when this slab stores its own height override. */
  heightOverride: boolean;
  /** Slab length in inches, exact decimal text, with any override applied. */
  length: string;
  /** True when this slab stores its own length override. */
  lengthOverride: boolean;
  /** `LOT-n` while the slab is a lot member; null otherwise and for every reader. */
  lotCode: string | null;
  notes: string;
  /** The quarry id, on rows a form reads; the list read carries the name only. */
  quarryId?: string;
  /** Sawing share of the derived cost as exact decimal text; null for non-admins. */
  sawingCost: string | null;
  /** Absorbed scrap share of the derived cost as exact decimal text; null for non-admins. */
  scrapCost: string | null;
  serial: number;
  slabId: string;
  stage: string;
  status: string;
  /** Slab thickness in millimetres, exact decimal text, with any override applied. */
  thickness: string;
  /** True when this slab stores its own thickness override. */
  thicknessOverride: boolean;
  version: number;
}

export interface SawingJob {
  /** Frozen cost per sq. ft. of output as exact decimal text; null for non-admins. */
  appliedAreaRate: string | null;
  /** Frozen factory power cost per sq. ft. as exact decimal text, when the read supplies it. */
  appliedPowerRate?: string | null;
  colourName: string;
  createdAt: string;
  cutAxis: "width" | "height";
  /** Reference number of the dressing entry that produced the sawn piece. */
  dressingNumber: number;
  id: string;
  /** Saw kerf in millimetres, exact decimal text. */
  kerf: string;
  machineId: string;
  machineName: string;
  notes: string;
  /** Code of the dressed piece this job consumed. */
  pieceCode: string;
  quarryName: string;
  ranges: SawingRange[];
  /** Floating local date and time, `YYYY-MM-DDTHH:MM`, like a datetime-local input. */
  sawedIn: string;
  sawedOut: string;
  sawingCode: string;
  sawingNumber: number;
  slabs: Slab[];
  /** Slab thickness in millimetres, exact decimal text. */
  thickness: string;
  updatedAt: string;
  version: number;
}

export interface SawingPage {
  jobs: SawingJob[];
  nextCursor: number | null;
}

export interface SawingCreated {
  sawingCode: string;
  sawingId: string;
  sawingNumber: number;
  version: number;
}

export type SawingUpdated = SawingCreated;

export interface SlabUpdated {
  code: string;
  slabId: string;
  version: number;
}

/**
 * One page of the "Dressed piece code" picker: the piece's code and measurement, its block, and
 * the dressing entry it came from, in the option order the old list had.
 */
export interface SawingPieceCandidate {
  /** The block's code, e.g. `PQ-4-26`. */
  blockCode: string;
  /** The dressed piece's code, as the form stores it (`PQ-4-26/1`). */
  code: string;
  /** The dressing entry that measured this revision. */
  dressingNumber: number;
  /** Piece height in centimetres, exact decimal text. */
  height: string;
  /** Piece length in centimetres, exact decimal text. */
  length: string;
  /** The block's colour name. */
  material: string;
  /** Piece width in centimetres, exact decimal text. */
  width: string;
}

/**
 * One picked piece's own rows, in the form's record shapes: its block's dressing entries (the
 * current revision and any consumption) and the jobs that already use its code.
 */
export interface SawingPieceSource {
  /** The piece code the rows answer. */
  code: string;
  /** Whether a sawing job already uses this piece code (the picker's own exclusion test). */
  consumed: boolean;
  /** The rows `mapFactoryFormContext` built: the block's dressing entries and the code's jobs. */
  context: FactoryFormContextInput;
}

/**
 * One row of the paged sawing read. Every display cell the table shows besides the record's own
 * fields is computed by the server, so the page render never walks the job's ranges or slabs.
 */
export interface SawingTableRow {
  /** The reader is an administrator and no slab of the job is processed, lotted, scrapped, booked or sold. */
  canDelete: boolean;
  colourName: string;
  /** Dimensional wastage volume in m³, exact decimal text. */
  dimensionalWastage: string;
  /** Elapsed hours between IN and OUT, exact decimal text. */
  hours: string;
  /** `SAW-n`, the record id the row actions address. */
  id: string;
  idealCount: number;
  /** Dressed-piece input volume in m³, exact decimal text. */
  inputVolume: string;
  machineName: string;
  /** Output area in sq. ft., exact decimal text, unrounded. */
  outputArea: string;
  pieceCode: string;
  /** Floating local IN date and time, `YYYY-MM-DDTHH:MM`. */
  sawedIn: string;
  /** Frozen sawing cost in ₹, exact decimal text; null when the reader is not an admin. */
  sawingCost: string | null;
  sawingId: string;
  sawingNumber: number;
  /** Total wastage volume in m³, exact decimal text. */
  sawingWastage: string;
  slabCount: number;
  /** Slab thickness in millimetres, exact decimal text. */
  thickness: string;
  /** The job's stored version, which a delete must match. */
  version: number;
}

/** One output-dimension range of a job's details sheet, in position order. */
export interface SawingDetailRange {
  /** First serial covered, exact integer text. */
  from: string;
  /** Slab height (the second face dimension), exact decimal text, inches. */
  height: string;
  /** Slab length, exact decimal text, inches. */
  length: string;
  /** Last serial covered, exact integer text. */
  to: string;
}

/**
 * The sawing details sheet, computed by `get_sawing_detail`. Measurements are shortest round-trip
 * text of the browser's own doubles, so the existing formatters print the same digits; the frozen
 * tariff and cost are null for an employee.
 */
export interface SawingDetail {
  /** The source piece's dimensions in centimetres, exact decimal text. */
  blockDimensions: { height: string; length: string; width: string };
  /** `fullFace − output` in m³, double text. */
  dimensionalWastage: string;
  /** Elapsed hours between IN and OUT, double text; null while not a positive interval. */
  hours: string | null;
  /** `SAW-n`. */
  id: string;
  /** The exact ideal slab count the output is compared with. */
  idealCount: number;
  /** The dressed piece's input volume in m³, double text. */
  inputVolume: string;
  /** Saw kerf in millimetres, exact decimal text. */
  kerf: string;
  machine: string;
  notes: string;
  /** `input − fullFace` in m³, double text. */
  otherLoss: string;
  /** Output area in sq. ft., double text. */
  outputArea: string;
  /** The summed measured slab volume in m³, double text. */
  outputVolume: string;
  /** The code of the dressed piece this job consumed. */
  piece: string;
  ranges: SawingDetailRange[];
  /** Floating local IN date and time, `YYYY-MM-DDTHH:MM`. */
  sawedIn: string;
  sawedOut: string;
  /** Frozen sawing cost in ₹, double text; null for an employee. */
  sawingCost: string | null;
  /** Frozen cost per sq. ft. in ₹, exact decimal text; null for an employee. */
  sawingTariff: string | null;
  /** The produced slabs' codes in serial order. */
  slabCodes: string[];
  /** The last range's serial, else the number of produced slabs. */
  slabCount: number;
  /** The source piece's second face dimension in inches, double text. */
  sourceHeightIn: string;
  /** The source piece's length in inches, double text. */
  sourceLengthIn: string;
  /** Slab thickness in millimetres, exact decimal text. */
  thickness: string;
  /** `input − output` in m³, double text. */
  wastage: string;
}

/** One page of the sawing read: the rows and the count after every filter. */
export interface SawingTablePage {
  rows: SawingTableRow[];
  total: number;
}

export interface SawingTableParams {
  facets: {
    colour: string[];
    machine: string[];
    outputVariance: string[];
    quarry: string[];
  };
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  to: string | null;
}

export interface SawingFilterOptions {
  colours: string[];
  machines: string[];
  /** The variances present, `above`, `below` or `matches`. */
  outputVariance: string[];
  quarries: string[];
}
