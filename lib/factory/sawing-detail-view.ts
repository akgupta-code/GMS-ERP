import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, formatDurationHours, wastageText } from "@/lib/factory/factory-operations";
import { slabDimensionText } from "@/lib/factory/slab-dimensions";
import type { SawingDetail, SawingTableRow } from "@/types/sawing";
import { formatDisplayDateTime } from "@/utils/format-date";
import { formatAmount, formatCost } from "@/utils/format-money";
import { pluralize } from "@/utils/pluralize";

/**
 * The sawing sheet as a render input. Every value the row cannot prove stays `undefined` and paints
 * a skeleton; the detail read fills it in.
 */
export interface SawingDetailView {
  blockDimensions?: string;
  dimensionalWastage?: string;
  dressedPiece?: string;
  duration?: string;
  inputVolume?: string;
  kerf?: string;
  machine?: string;
  notes?: string;
  otherLoss?: string;
  outputArea?: string;
  outputCount?: string;
  outputVolume?: string;
  sawedIn?: string;
  sawedOut?: string;
  sawingCost?: string;
  sawingTariff?: string;
  /** The produced slabs' codes; `undefined` until the detail read lands. */
  slabCodes?: string[];
  slabDimensions?: string;
  sourceSlabDimensions?: string;
  thickness?: string;
  totalWastage?: string;
}

/** A row-less open: nothing is known until the detail read lands. */
export const SAWING_DETAIL_SKELETON: SawingDetailView = {};

export function sawingDetailView(detail: SawingDetail): SawingDetailView {
  const inputVolume = Number(detail.inputVolume);
  return {
    blockDimensions: `${detail.blockDimensions.length} × ${detail.blockDimensions.width} × ${detail.blockDimensions.height} cm`,
    dimensionalWastage: wastageText(Number(detail.dimensionalWastage), inputVolume),
    dressedPiece: formatFactoryCode(detail.piece),
    duration: formatDurationHours(detail.hours === null ? null : Number(detail.hours)),
    inputVolume: `${decimal(inputVolume, 3)} m³`,
    kerf: detail.kerf,
    machine: detail.machine,
    notes: detail.notes,
    otherLoss: wastageText(Number(detail.otherLoss), inputVolume),
    outputArea: `${decimal(Number(detail.outputArea))} sq. ft.`,
    outputCount: `${detail.slabCount} / ${pluralize(detail.idealCount, "slab")}`,
    outputVolume: `${decimal(Number(detail.outputVolume), 3)} m³`,
    sawedIn: formatDisplayDateTime(detail.sawedIn),
    sawedOut: formatDisplayDateTime(detail.sawedOut),
    sawingCost: detail.sawingCost === null ? "—" : formatCost(detail.sawingCost),
    sawingTariff:
      detail.sawingTariff === null ? "—" : `${formatAmount(detail.sawingTariff)} / sq. ft.`,
    slabCodes: detail.slabCodes,
    // The job's flat values carry the first range's dimensions; without ranges the browser's
    // `slabDimensionText` prints its empty form.
    slabDimensions:
      detail.ranges.length > 0
        ? detail.ranges
            .map(
              (range) =>
                `${range.from}–${range.to}: ${slabDimensionText({ dimensionUnit: "in", length: range.length, width: range.height })}`
            )
            .join("; ")
        : slabDimensionText({}),
    sourceSlabDimensions: slabDimensionText({
      dimensionUnit: "in",
      length: detail.sourceLengthIn,
      width: detail.sourceHeightIn,
    }),
    thickness: detail.thickness,
    totalWastage: wastageText(Number(detail.wastage), inputVolume),
  };
}

/**
 * The row's own first paint. Both reads take every cell from `app_private.sawing_job_cells` or the
 * same `to_char`/`trim_scale` expression, so the shared formatters print identical digits: the
 * dressed piece, the (maybe negative) elapsed hours, the output area and count against the same
 * exact ideal floor, the input volume, both wastage volumes, the thickness and the cost the cells
 * helper and `output_area × applied_area_rate` produce. The block dimensions, the source slab face,
 * the output ranges, the kerf, the out timestamp, the other sawing loss, the tariff, the notes and
 * the generated codes are detail-only.
 */
export function sawingPreview(row: SawingTableRow): SawingDetailView {
  const inputVolume = Number(row.inputVolume);
  const hours = Number(row.hours);
  return {
    dimensionalWastage: wastageText(Number(row.dimensionalWastage), inputVolume),
    dressedPiece: formatFactoryCode(row.pieceCode),
    // `get_sawing_detail` returns null hours unless the interval is positive, which is this test.
    duration: formatDurationHours(hours > 0 ? hours : null),
    inputVolume: `${decimal(inputVolume, 3)} m³`,
    machine: row.machineName,
    outputArea: `${decimal(Number(row.outputArea))} sq. ft.`,
    outputCount: `${row.slabCount} / ${pluralize(row.idealCount, "slab")}`,
    sawedIn: formatDisplayDateTime(row.sawedIn),
    sawingCost: row.sawingCost === null ? "—" : formatCost(row.sawingCost),
    thickness: row.thickness,
    totalWastage: wastageText(Number(row.sawingWastage), inputVolume),
  };
}
