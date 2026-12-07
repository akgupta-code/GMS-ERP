import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, formatSaleAllowance } from "@/lib/factory/factory-operations";
import type { SaleCostNote } from "@/types/master-rate";
import type { SaleBookingDetailDispatch, SaleBookingDetailLot } from "@/types/sale-booking-detail";
import type { SaleDetail, SaleDetailRow } from "@/types/sale-detail";
import type { SaleTableRow } from "@/types/sales";
import {
  addExact,
  type ExactFraction,
  exactFractionText,
  integerExact,
  toExactFraction,
} from "@/utils/exact-decimal";
import { formatDisplayDate } from "@/utils/format-date";
import { formatAmount, formatCost } from "@/utils/format-money";

/**
 * The sale sheet as a render input. Every value the row cannot prove stays `undefined` and paints a
 * skeleton; the detail read fills it in.
 */
export interface SaleDetailView {
  actualSqft?: string;
  /** `formatCost` text of the frozen allocated cost; hidden from employees. */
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
  /** `formatAmount` text of the revenue less the allocated cost; hidden from employees. */
  net?: string;
  notes?: string;
  /** The sold-slab count as the sheet prints it. */
  piecesSelected?: string;
  /** The billed-weighted average rate as the bare number the sheet shows an administrator. */
  pricePerSqft?: string;
  rows?: SaleDetailRow[];
  /** `formatAmount` text of the billed-weighted average rate; hidden from employees. */
  salePrice?: string;
  /** `formatAmount` text of the frozen sale value; hidden from employees. */
  saleValue?: string;
  /** `formatDisplayDate` text. */
  soldOn?: string;
}

/** A row-less open: nothing is known until the detail read lands. */
export const SALE_DETAIL_SKELETON: SaleDetailView = {};

function sumExact(values: readonly string[]): ExactFraction {
  return values.reduce(
    (total, value) => addExact(total, toExactFraction(value) ?? integerExact(0)),
    integerExact(0)
  );
}

/**
 * The sale's cost note once a rate was corrected after dispatch: the slabs' summed difference, the
 * cost at sale and the corrected cost. `null` while the sums cancel out. The sums are exact.
 */
export function saleCostNote(notes: readonly SaleCostNote[]): string | null {
  const difference = sumExact(notes.map((note) => note.difference));
  if (difference.numerator === BigInt(0)) {
    return null;
  }
  const magnitude = difference.numerator < BigInt(0) ? -difference.numerator : difference.numerator;
  const amount = formatCost(
    exactFractionText({ denominator: difference.denominator, numerator: magnitude })
  );
  const costAtSale = formatCost(exactFractionText(sumExact(notes.map((note) => note.costAtSale))));
  const costNow = formatCost(exactFractionText(sumExact(notes.map((note) => note.costNow))));
  const basis = `Rates were corrected after dispatch (cost at sale ${costAtSale}, corrected ${costNow}).`;
  return difference.numerator > BigInt(0)
    ? `Not in sale cost: ${amount}. ${basis}`
    : `Sale cost includes ${amount} extra. ${basis}`;
}

/** A lot's sheet label: the `#LOT-n` code and its name, as `getBookingLotLabel` builds it. */
function lotLabel(lot: { lotName: string; lotNumber: number }): string {
  return `${formatFactoryCode(`LOT-${lot.lotNumber}`)}${lot.lotName ? ` · ${lot.lotName}` : ""}`;
}

export function saleDetailView(detail: SaleDetail): SaleDetailView {
  return {
    actualSqft: decimal(detail.actualSqft),
    ...(detail.allocatedCost === null ? {} : { allocatedCost: formatCost(detail.allocatedCost) }),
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
    ...(detail.net === null ? {} : { net: formatAmount(detail.net) }),
    notes: detail.notes,
    piecesSelected: String(detail.slabCount),
    ...(detail.averageRate === null
      ? {}
      : { pricePerSqft: String(detail.averageRate), salePrice: formatAmount(detail.averageRate) }),
    rows: detail.rows,
    ...(detail.saleValue === null ? {} : { saleValue: formatAmount(detail.saleValue) }),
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
    ...(row.net === null ? {} : { net: formatAmount(Number(row.net)) }),
    piecesSelected: String(row.itemCount),
    ...(row.price === null
      ? {}
      : { pricePerSqft: String(Number(row.price)), salePrice: formatAmount(Number(row.price)) }),
    soldOn: formatDisplayDate(row.soldOn),
  };
}
