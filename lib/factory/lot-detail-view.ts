import { decimal, formatQuotedPrice } from "@/lib/factory/factory-operations";
import type { LotDetail } from "@/types/lot-detail";
import type { LotTableRow } from "@/types/lots";
import { formatDisplayDateTime } from "@/utils/format-date";

/**
 * The lot (inventory) sheet as a render input. Every value the row cannot supply stays `undefined`
 * and paints a skeleton; the detail read fills it in.
 */
export interface LotDetailView {
  /** The available slab count, printed as the summary strip prints it. */
  availableSlabs?: string;
  /** `decimal` text of the member area, sq. ft. */
  cumulativeArea?: string;
  /** Non-scrapped members a transfer can move; the Move slabs action's disable rule. */
  movableCount?: number;
  /** The lot's own name, `—` when it has none. */
  name?: string;
  /** The lot's own notes, as the row and the detail read both carry them. */
  notes?: string;
  /** `money` text, or `Not set`. */
  quotedPrice?: string;
  /** The booking-reserved slab count. */
  reservedSlabs?: string;
  /** The members' collapsed slab codes. */
  slabUins?: string;
  /** `inventorySourceQuarry` text, `—` when no member or frozen quarry exists. */
  sourceQuarry?: string;
  /** `formatDisplayDateTime` text. */
  stockedAt?: string;
  /** The non-scrapped member count. */
  totalSlabs?: string;
}

/** A row-less open: nothing is known until the detail read lands. */
export const LOT_DETAIL_SKELETON: LotDetailView = {};

export function lotDetailView(detail: LotDetail): LotDetailView {
  return {
    availableSlabs: String(detail.availableSlabs),
    cumulativeArea: decimal(Number(detail.area)),
    movableCount: detail.movableCount,
    name: detail.name.trim() ? detail.name : "—",
    notes: detail.notes,
    quotedPrice: formatQuotedPrice(detail.quotedPrice ?? undefined),
    reservedSlabs: String(detail.reservedSlabs),
    slabUins: detail.slabUins,
    sourceQuarry: detail.sourceQuarry,
    stockedAt: formatDisplayDateTime(detail.stockedAt),
    totalSlabs: String(detail.totalSlabs),
  };
}

/**
 * The row's own first paint. `query_lots` and `get_lot_detail` both read their counts, cumulative
 * area, quoted price and stocked date from the same `app_private.lot_table_cells` and stored
 * `lots` columns (`get_lot_detail` recomputes the identical cells by calling it again), so every
 * printed digit matches. The source quarry needs the distinct member quarries in global slab rank
 * order, which the row's grouped cells do not carry, and the slab UIN list is the detail read's own
 * SQL collapse of the member codes (`app_private.format_slab_code_list`), so both wait.
 */
export function lotPreview(row: LotTableRow): LotDetailView {
  return {
    availableSlabs: String(row.availableSlabs),
    cumulativeArea: decimal(Number(row.cumulativeArea)),
    name: row.name.trim() ? row.name : "—",
    notes: row.notes,
    quotedPrice: formatQuotedPrice(row.quotedPrice ?? undefined),
    reservedSlabs: String(row.reservedSlabs),
    stockedAt: formatDisplayDateTime(row.stockedAt),
    totalSlabs: String(row.totalSlabs),
  };
}
