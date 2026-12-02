import type { PageSize } from "@/lib/factory/data";
import type { FactoryFormContextInput } from "@/types/factory-form-context";

export interface DressingCut {
  /** Exact decimal text; null when the reader is not an admin (cost is admin-only). */
  appliedCostPerCut: string | null;
  cutId: string;
  /** Stable row identity; the form sends it back so an unchanged row keeps its rate. */
  cutKey: string;
  machineId: string;
  machineName: string;
}

export interface DressingLine {
  /** Exact decimal text, centimetres. */
  height: string;
  length: string;
  pieceCode: string;
  width: string;
}

export interface DressingEntry {
  /** Root purchased block shared by this entry's pieces. */
  blockCode: string;
  colourName: string;
  createdAt: string;
  cuts: DressingCut[];
  /** Floating local date and time, `YYYY-MM-DDTHH:MM`, like a datetime-local input. */
  dressedAt: string;
  dressingCode: string;
  dressingNumber: number;
  id: string;
  /** Producer entry of the consumed revision; null for an initial dressing. */
  inputDressingNumber: number | null;
  inputPieceCode: string | null;
  lines: DressingLine[];
  notes: string;
  /** Highest block-wide piece number, so the form predicts the next code exactly. */
  pieceSequence: number;
  quarryName: string;
  updatedAt: string;
  version: number;
}

export interface DressingPage {
  entries: DressingEntry[];
  nextCursor: number | null;
}

/** The server-computed cells of one `/pieces` table row. Volumes and rates are exact decimal text. */
export interface DressingTableRow {
  /** The reader is an administrator and no output of the entry is consumed or sawn. */
  canDelete: boolean;
  colour: string;
  cuts: number;
  /** Local date and time, `YYYY-MM-DDTHH:MM`, like the record's `dressed` value. */
  dressedAt: string;
  /** `DRS-n`, the reference the editor and the details sheet are looked up by. */
  dressingCode: string;
  /** Admin-only summed cut rates in ₹ as exact decimal text; null for an employee. */
  dressingCost: string | null;
  /** The entry's uuid, the id a delete addresses. */
  dressingId: string;
  dressingNumber: number;
  /** The input code: the received block for an initial dressing, else the consumed piece. */
  inputCode: string;
  /** The input revision's dimensions in centimetres, exact decimal text. */
  inputHeight: string;
  inputLength: string;
  /** The input revision's volume in m³, exact decimal text. */
  inputVolume: string;
  inputWidth: string;
  /** The distinct cut machines, in first-cut order, `, `-joined. */
  machines: string;
  outputCount: number;
  /** The dressed output volume in m³, exact decimal text. */
  outputVolume: string;
  /** The entry's stored version, which a delete must match. */
  version: number;
  /** `max(0, input − output)` in m³, exact decimal text. */
  wastage: string;
  wastagePercent: string;
}

/** One page of the dressing read: the rows and the count after every filter. */
export interface DressingTablePage {
  rows: DressingTableRow[];
  total: number;
}

export interface DressingTableParams {
  facets: {
    colour: string[];
    inputType: string[];
    machine: string[];
    quarry: string[];
  };
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  to: string | null;
}

/** Centimetre dimensions as the lists print them, exact decimal text. */
export interface DressingDetailDimensions {
  height: string;
  length: string;
  width: string;
}

/** One machine's cuts in a dressing entry's details sheet. */
export interface DressingDetailCut {
  /** That machine's summed cut rates in ₹; null for an employee. */
  cost: string | null;
  count: number;
  machine: string;
}

/** One dressed output revision, in position order. */
export interface DressingDetailOutput {
  code: string;
  /** Centimetres, exact decimal text. */
  height: string;
  length: string;
  width: string;
}

/**
 * The dressing details sheet, computed by `get_dressing_detail`. Volumes and percentages are the
 * browser's own doubles as shortest round-trip text, so the existing formatters print the same
 * digits. Money is null for an employee.
 */
export interface DressingDetail {
  cuts: DressingDetailCut[];
  /** Floating local date and time, `YYYY-MM-DDTHH:MM`. */
  dressedAt: string;
  /** The summed output volume in m³, double text. */
  dressedVolume: string;
  /** Summed cut rates in ₹; null for an employee. */
  dressingCost: string | null;
  /** `DRS-n`. */
  id: string;
  /** The consumed revision's dimensions; null when unmeasured. */
  inputDimensions: DressingDetailDimensions | null;
  /** Producer entry, `DRS-n`; null for an initial dressing. */
  inputDressing: string | null;
  /** The consumed piece code; null for an initial dressing. */
  inputPiece: string | null;
  /** The consumed volume in m³, double text. */
  inputVolume: string;
  notes: string;
  /** The root block's received dimensions; null when unmeasured. */
  originalDimensions: DressingDetailDimensions | null;
  /** The root block's received volume in m³, double text. */
  originalVolume: string;
  outputs: DressingDetailOutput[];
  parentBlock: string;
  /** `max(0, input − output)` in m³, double text. */
  wastage: string;
  /** The unclamped difference as a percentage of the input, double text. */
  wastagePercent: string;
}

/** One row of the "Block / dressed piece" picker: a received block or a current dressed piece. */
export interface DressingCandidate {
  /** The block or piece code, as the form stores it (`PQ-2-26`, `PQ-2-26/1`). */
  code: string;
  kind: "block" | "piece";
}

/** One picked source's own rows, in the form's record shapes, plus what the pick names. */
export interface DressingCandidateDetail {
  code: string;
  /** The rows `mapFactoryFormContext` built: the block's purchase row, receipt lines, entries. */
  context: FactoryFormContextInput;
  kind: "block" | "piece";
  /** Whether a sawing job already uses this piece code (the picker's own exclusion test). */
  usedBySawing: boolean;
}

/** The quarries, colours, machines and input types the `/pieces` table filters by. */
export interface DressingFilterOptions {
  colours: string[];
  inputTypes: string[];
  machines: string[];
  quarries: string[];
}

export interface DressingCreated {
  dressingCode: string;
  dressingId: string;
  dressingNumber: number;
  version: number;
}

export type DressingUpdated = DressingCreated;
