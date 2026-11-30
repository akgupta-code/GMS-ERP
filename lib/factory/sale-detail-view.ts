import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, formatSaleAllowance, money } from "@/lib/factory/factory-operations";
import type { SaleBookingDetailDispatch, SaleBookingDetailLot } from "@/types/sale-booking-detail";
import type { SaleDetail, SaleDetailRow } from "@/types/sale-detail";
import type { SaleTableRow } from "@/types/sales";
import { formatDisplayDate } from "@/utils/format-date";

/**
 * The sale sheet as a render input. Every value the row cannot prove stays `undefined` and paints a
 * skeleton; the detail read fills it in.
 */
export interface SaleDetailView {
  actualSqft?: string;
  /** `money` text of the frozen allocated cost; hidden from employees. */
  allocatedCost?: string;
  /** `formatSaleAllowance` text. */
  allowance?: string;
  billedSqft?: string;
  /** `BKG-n`, printed exactly as stored rather than through `formatFactoryCode`. */
  bookingCode?: string;
  chargeableSqft?: string;
  customerName?: string;
  /** The display's signed percentage. */
  difference?: string;
  dispatches?: SaleBookingDetailDispatch[];
  /** The first lot in load order: the "Inventory lot" row. */
  inventoryLot?: string;
  /** Every lot code with its name: the "Lots" row. */
  lots?: string;
  lotTotals?: SaleBookingDetailLot[];
  /** `money` text of the revenue less the allocated cost; hidden from employees. */
  net?: string;
  notes?: string;
  /** The sold-slab count as the sheet prints it. */
  piecesSelected?: string;
  /** The billed-weighted average rate as the bare number the sheet shows an administrator. */
  pricePerSqft?: string;
  rows?: SaleDetailRow[];
  /** `money` text of the billed-weighted average rate; hidden from employees. */
  salePrice?: string;
  /** `money` text of the frozen sale value; hidden from employees. */
  saleValue?: string;
  /** `formatDisplayDate` text. */
  soldOn?: string;
}

/** A row-less open: nothing is known until the detail read lands. */
export const SALE_DETAIL_SKELETON: SaleDetailView = {};

/** A lot's sheet label: the `#LOT-n` code and its name, as `getBookingLotLabel` builds it. */
function lotLabel(lot: { lotName: string; lotNumber: number }): string {
  return `${formatFactoryCode(`LOT-${lot.lotNumber}`)}${lot.lotName ? ` · ${lot.lotName}` : ""}`;
}

export function saleDetailView(detail: SaleDetail): SaleDetailView {
  return {
    actualSqft: decimal(detail.actualSqft),
    ...(detail.allocatedCost === null ? {} : { allocatedCost: money(detail.allocatedCost) }),
    allowance: formatSaleAllowance(detail.allowance),
    billedSqft: decimal(detail.billedSqft),
    bookingCode: `BKG-${detail.bookingNumber}`,
    chargeableSqft: decimal(detail.chargeableSqft),
    customerName: detail.customerName,
    difference: `${detail.difference >= 0 ? "+" : ""}${decimal(detail.difference)}%`,
    dispatches: detail.dispatches,
    inventoryLot: detail.lots[0] ? formatFactoryCode(`LOT-${detail.lots[0].lotNumber}`) : "—",
    lots: detail.lots.map(lotLabel).join(", ") || "—",
    lotTotals: detail.lotTotals,
    ...(detail.net === null ? {} : { net: money(detail.net) }),
    notes: detail.notes,
    piecesSelected: String(detail.slabCount),
    ...(detail.averageRate === null
      ? {}
      : { pricePerSqft: String(detail.averageRate), salePrice: money(detail.averageRate) }),
    rows: detail.rows,
    ...(detail.saleValue === null ? {} : { saleValue: money(detail.saleValue) }),
    soldOn: formatDisplayDate(detail.soldOn),
  };
}

/**
 * The row's own first paint. `query_sales` and `get_sale_detail` both read the buyer's name, the booking
 * number, the sold-slab count, the area and value totals accumulated over the same load items in
 * `(dispatch, item)` order with `extra_float_digits = 3`, the difference percentage built from those same
 * doubles, and the first lot in load order, so `Number()` on either text restores the same double and the
 * shared formatters print identical digits. The row carries no lot names, allowance, notes, measurement
 * rows, dispatch history or allocated cost, so those wait for the detail.
 */
export function salePreview(row: SaleTableRow): SaleDetailView {
  const billed = Number(row.billedSqft);
  const difference = Number(row.difference);
  return {
    actualSqft: decimal(Number(row.actualSqft)),
    billedSqft: decimal(billed),
    bookingCode: row.bookingCode,
    chargeableSqft: decimal(billed),
    customerName: row.party,
    difference: `${difference >= 0 ? "+" : ""}${decimal(difference)}%`,
    inventoryLot: row.lotCodes[0] ? formatFactoryCode(row.lotCodes[0]) : "—",
    ...(row.net === null ? {} : { net: money(Number(row.net)) }),
    piecesSelected: String(row.itemCount),
    ...(row.price === null
      ? {}
      : { pricePerSqft: String(Number(row.price)), salePrice: money(Number(row.price)) }),
    soldOn: formatDisplayDate(row.soldOn),
  };
}
