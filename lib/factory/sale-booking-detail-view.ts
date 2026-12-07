import type { RecordStatus } from "@/lib/factory/data";
import { decimal, formatSaleAllowance } from "@/lib/factory/factory-operations";
import type {
  SaleBookingDetail,
  SaleBookingDetailChange,
  SaleBookingDetailDispatch,
  SaleBookingDetailPendingDispatch,
  SaleBookingDetailTables,
} from "@/types/sale-booking-detail";
import type { SaleBookingTableRow } from "@/types/sale-bookings";
import { formatDisplayDate } from "@/utils/format-date";
import { formatAmount } from "@/utils/format-money";

/** A booking is active while it can still dispatch; its remaining value follows the same rule. */
function isActiveStatus(status: string): boolean {
  return status === "Booked" || status === "Partially dispatched";
}

/**
 * The sale booking sheet as a render input. Every value the row cannot supply stays `undefined`
 * and paints a skeleton; the detail read fills it in.
 */
export interface SaleBookingDetailView {
  /** `formatSaleAllowance` text, `—` when the balance has an unmeasured line. */
  allowance?: string;
  /** `formatDisplayDate` text. */
  bookedOn?: string;
  /** The cancellation date, absent until the detail read. */
  cancelledAt?: string | null;
  /** The dispatch action's enabled state, the readiness function the row's badge also reads. */
  canDispatch?: boolean;
  customerName?: string;
  /** The completed load count, so the action reads `Cancel remaining booking`. */
  dispatchCount?: number;
  dispatchedSlabs?: number;
  /** `formatAmount` text, administrators only. */
  dispatchedValue?: string;
  /** The completed loads and their measurement rows. */
  dispatches?: SaleBookingDetailDispatch[];
  /** True while a dispatch request waits; the row carries this flag too. */
  hasPendingDispatch?: boolean;
  /** The approved revisions, newest last. */
  history?: SaleBookingDetail["history"];
  notes?: string;
  /** The employee's change awaiting review, or `null` when none. */
  pendingChange?: SaleBookingDetailChange | null;
  /** The dispatch request awaiting review, or `null` when none. */
  pendingDispatch?: SaleBookingDetailPendingDispatch | null;
  /** The readiness word `booking_dispatch_readiness` computes. */
  readinessLabel?: string;
  /** The badge's word: the status, or `Awaiting approval` while something waits. */
  recordStatus?: RecordStatus;
  /** The booking reference the heading, the actions and the cancel dialog address, `BKG-n`. */
  reference?: string;
  /** The balance's slab count, whatever the status. */
  releasedSlabs?: number;
  /** The balance selection's lot totals and measurement rows. */
  remaining?: SaleBookingDetailTables;
  /** `decimal` area text. */
  remainingBilledSqft?: string;
  /** The balance's slab count once the booking can no longer dispatch. */
  remainingSlabs?: number;
  /** `formatAmount` text or `Pending pricing`, administrators only. */
  remainingValue?: string;
  /** The saved revision a write expects; only the detail read carries it. */
  revision?: number;
  /** The booking's own status, which decides the cancelled and active wording. */
  status?: string;
  totalSlabs?: number;
}

/** A row-less open: nothing is known until the detail read lands. */
export const SALE_BOOKING_DETAIL_SKELETON: SaleBookingDetailView = {};

export function saleBookingDetailView(detail: SaleBookingDetail): SaleBookingDetailView {
  const { progress } = detail;
  const active = isActiveStatus(detail.status);
  // A null value is the employee mask, not a figure: the sheet paints these for administrators.
  const remainingValue =
    progress.remainingValue === null
      ? {}
      : {
          remainingValue:
            active && !progress.remainingPriced
              ? "Pending pricing"
              : formatAmount(active ? progress.remainingValue : 0),
        };
  return {
    allowance: formatSaleAllowance(progress.allowance),
    bookedOn: formatDisplayDate(detail.bookedOn),
    cancelledAt: detail.cancelledAt,
    canDispatch: detail.readiness.canDispatch,
    customerName: detail.customerName,
    dispatchCount: detail.dispatchCount,
    dispatchedSlabs: progress.dispatchedSlabs,
    ...(progress.dispatchedValue === null
      ? {}
      : { dispatchedValue: formatAmount(progress.dispatchedValue) }),
    dispatches: detail.dispatches,
    hasPendingDispatch: detail.pendingDispatch !== null,
    history: detail.history,
    notes: detail.notes,
    pendingChange: detail.pendingChange,
    pendingDispatch: detail.pendingDispatch,
    readinessLabel: detail.readiness.label,
    recordStatus: detail.recordStatus,
    reference: `BKG-${detail.bookingNumber}`,
    releasedSlabs: progress.releasedSlabs,
    remaining: detail.remaining,
    remainingBilledSqft: decimal(progress.remainingBilledSqft),
    remainingSlabs: progress.remainingSlabs,
    ...remainingValue,
    revision: detail.revision,
    status: detail.status,
    totalSlabs: progress.totalSlabs,
  };
}

/**
 * The row's own first paint. The counts and the granted-date are the same stored integers and the
 * same `YYYY-MM-DD` text in both reads; the areas and the allowance are the same ordered ledger
 * sums (`query_sale_bookings` and `get_sale_booking_detail` both accumulate each line in position
 * order, each load in dispatch order), returned as short-float text by both, so `Number()` restores
 * the identical double and the shared formatter prints the same digits.
 */
export function saleBookingPreview(row: SaleBookingTableRow): SaleBookingDetailView {
  return {
    allowance: formatSaleAllowance(row.allowance === null ? null : Number(row.allowance)),
    bookedOn: formatDisplayDate(row.bookedOn),
    canDispatch: row.canDispatch,
    customerName: row.customerName,
    dispatchedSlabs: row.dispatchedSlabs,
    hasPendingDispatch: row.pendingDispatch,
    readinessLabel: row.dispatchLabel,
    recordStatus: row.status as RecordStatus,
    reference: row.id,
    // The balance's slab count: the total less the dispatched, as the detail read reports it.
    releasedSlabs: row.totalSlabs - row.dispatchedSlabs,
    remainingBilledSqft: decimal(Number(row.remainingBilledSqft)),
    remainingSlabs: row.remainingSlabs,
    status: row.status,
    totalSlabs: row.totalSlabs,
  };
}
