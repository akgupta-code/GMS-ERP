import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal } from "@/lib/factory/factory-operations";
import type { DressingDetail, DressingDetailDimensions, DressingTableRow } from "@/types/dressing";
import { formatDisplayDateTime } from "@/utils/format-date";
import { formatCost } from "@/utils/format-money";

/** One machine's cuts as the sheet prints them. */
export interface DressingCutGroupView {
  /** That machine's summed cut rates in ₹; hidden from employees, unknown until the detail read. */
  cost?: number;
  /** That machine's cut count; unknown until the detail read. */
  count?: number;
  machine: string;
}

/** One dressed output revision. */
export interface DressingOutputView {
  code: string;
  dimensions: string;
}

/**
 * The dressing sheet as a render input. Every value the row cannot prove stays `undefined` and
 * paints a skeleton; the detail read fills it in.
 */
export interface DressingDetailView {
  cutGroups?: DressingCutGroupView[];
  /** `formatDisplayDateTime` text, `—` when the entry has no timestamp. */
  dressedAt?: string;
  dressedVolume?: string;
  dressingCost?: string;
  inputDimensions?: string;
  inputDressing?: string;
  inputPiece?: string;
  inputVolume?: string;
  notes?: string;
  originalDimensions?: string;
  originalVolume?: string;
  /** The output row count, so a row-less body can size its skeleton list. */
  outputCount?: number;
  outputRows?: DressingOutputView[];
  parentBlock?: string;
  wastage?: string;
}

/** A row-less open: nothing is known until the detail read lands. */
export const DRESSING_DETAIL_SKELETON: DressingDetailView = {};

function dimensionsText(dimensions: DressingDetailDimensions | null): string {
  return dimensions
    ? `${dimensions.length} × ${dimensions.width} × ${dimensions.height} cm`
    : "Not measured";
}

/** The row's exact decimal dimensions, printed with the detail's own `Not measured` rule. */
function rowDimensionsText(length: string, width: string, height: string): string {
  return [length, width, height].every((value) => Number(value) > 0)
    ? `${length} × ${width} × ${height} cm`
    : "Not measured";
}

export function dressingDetailView(detail: DressingDetail): DressingDetailView {
  return {
    cutGroups: detail.cuts.map((cut) => ({
      cost: cut.cost === null ? 0 : Number(cut.cost),
      count: cut.count,
      machine: cut.machine,
    })),
    dressedAt: formatDisplayDateTime(detail.dressedAt),
    dressedVolume: `${decimal(Number(detail.dressedVolume), 3)} m³`,
    dressingCost: detail.dressingCost === null ? "—" : formatCost(detail.dressingCost),
    inputDimensions: dimensionsText(detail.inputDimensions),
    inputDressing: detail.inputDressing === null ? "—" : formatFactoryCode(detail.inputDressing),
    inputPiece: detail.inputPiece === null ? "—" : formatFactoryCode(detail.inputPiece),
    inputVolume: `${decimal(Number(detail.inputVolume), 3)} m³`,
    notes: detail.notes,
    originalDimensions: dimensionsText(detail.originalDimensions),
    originalVolume: `${decimal(Number(detail.originalVolume), 3)} m³`,
    outputCount: detail.outputs.length,
    outputRows: detail.outputs.map((output) => ({
      code: formatFactoryCode(output.code),
      dimensions: `${output.length} × ${output.width} × ${output.height} cm`,
    })),
    parentBlock: formatFactoryCode(detail.parentBlock),
    wastage: `${decimal(Number(detail.wastage), 3)} m³ · ${decimal(Number(detail.wastagePercent))}%`,
  };
}

/**
 * The row's own first paint. The input volume is the same `length × width × height ÷ 1 000 000`
 * double in both reads, so it always prints identically. The output volume and the cut-rate sum
 * are unordered aggregates in the row read but position/cut-ordered in the detail read, so their
 * bit equality is not guaranteed with more than one output or cut: those wait for the detail. With
 * a single output or cut the sum is that one value, which both reads compute identically.
 */
export function dressingPreview(row: DressingTableRow): DressingDetailView {
  const singleOutput = row.outputCount <= 1;
  const singleCut = row.cuts <= 1;
  // A null cost is the employee mask, not an unknown: the detail read masks it the same way.
  let dressingCost: string | undefined;
  if (row.dressingCost === null) {
    dressingCost = "—";
  } else if (singleCut) {
    dressingCost = formatCost(row.dressingCost);
  }
  return {
    cutGroups: row.machines
      ? row.machines.split(", ").map((machine) => ({
          ...(singleCut
            ? {
                count: 1,
                ...(row.dressingCost === null ? {} : { cost: Number(row.dressingCost) }),
              }
            : {}),
          machine,
        }))
      : [],
    dressedAt: formatDisplayDateTime(row.dressedAt),
    ...(dressingCost === undefined ? {} : { dressingCost }),
    ...(singleOutput
      ? {
          dressedVolume: `${decimal(Number(row.outputVolume), 3)} m³`,
          wastage: `${decimal(Number(row.wastage), 3)} m³ · ${decimal(Number(row.wastagePercent))}%`,
        }
      : {}),
    inputDimensions: rowDimensionsText(row.inputLength, row.inputWidth, row.inputHeight),
    inputVolume: `${decimal(Number(row.inputVolume), 3)} m³`,
    outputCount: row.outputCount,
  };
}
