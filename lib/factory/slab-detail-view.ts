import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, money, slabArea, wastageText } from "@/lib/factory/factory-operations";
import { slabDimensionText } from "@/lib/factory/slab-dimensions";
import type { SlabDetail, SlabDetailStatus, SlabTableRow } from "@/types/slabs";

/**
 * The slab sheet as a render input. Every value the row cannot supply stays `undefined` and paints
 * a skeleton; the detail read fills it in.
 */
export interface SlabDetailView {
  /** `decimal` text with its unit, sq. ft. */
  area?: string;
  /** `money` text, or `—` when the reader may not see accumulated cost (the line stays out). */
  cost?: string;
  /** `wastageText` text of the dimensional loss. */
  dimensionalWastage?: string;
  /** The large `slabDimensionText` line of the overview card. */
  dimensions?: string;
  notes?: string;
  /** The source piece code, formatted with `formatFactoryCode`. */
  piece?: string;
  /** The source quarry. */
  quarry?: string;
  /** The source piece's `slabDimensionText` face. */
  sourceDimensions?: string;
  status?: SlabDetailStatus;
  /** Slab thickness in millimetres, exact decimal text. */
  thickness?: string;
  /** `decimal` text with its unit, m³. */
  volume?: string;
}

/** A row-less open: nothing is known until the detail read lands. */
export const SLAB_DETAIL_SKELETON: SlabDetailView = {};

export function slabDetailView(detail: SlabDetail): SlabDetailView {
  return {
    area: `${decimal(Number(detail.area))} sq. ft.`,
    cost: detail.cost === null ? "—" : money(Number(detail.cost)),
    dimensionalWastage: wastageText(
      Number(detail.dimensionalWastage),
      Number(detail.fullFaceVolume)
    ),
    dimensions: slabDimensionText({
      dimensionUnit: "in",
      length: detail.length,
      width: detail.height,
    }),
    notes: detail.notes,
    piece: formatFactoryCode(detail.piece),
    quarry: detail.quarry,
    sourceDimensions: slabDimensionText({
      dimensionUnit: "in",
      length: detail.sourceLengthIn,
      width: detail.sourceHeightIn,
    }),
    status: detail.status,
    thickness: detail.thickness,
    volume: `${decimal(Number(detail.volume), 3)} m³`,
  };
}

/**
 * The row's own first paint. `query_slabs` returns the same `trim_scale(coalesce(override,
 * range))::text` dimensions the detail returns, so the dimension text, the area (both the same
 * double: `length × height ÷ 144`) and the cost (the same `job_slab_costs` numeric, printed through
 * `Number` → `money`) print identical digits. The volume, thickness, source-face dimensions,
 * wastage and notes are detail-only.
 *
 * The status is the row's own unless a booking holds the slab: the row prints `Reserved` there
 * while `app_private.slab_status` only knows `In lot`, so that one waits for the detail rather
 * than changing under the reader.
 */
export function slabPreview(row: SlabTableRow): SlabDetailView {
  return {
    area: `${decimal(
      slabArea({ dimensionUnit: "in", length: row.length, width: row.height })
    )} sq. ft.`,
    cost: row.cost === null ? "—" : money(Number(row.cost)),
    dimensions: slabDimensionText({ dimensionUnit: "in", length: row.length, width: row.height }),
    piece: formatFactoryCode(row.pieceCode),
    quarry: row.quarryName,
    ...(row.status === "Reserved" ? {} : { status: row.status as SlabDetailStatus }),
  };
}
