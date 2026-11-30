import type { RecordStatus } from "@/lib/factory/data";

/** One lot of a booking detail's lot table, with the server's computed figures. */ export interface SaleBookingDetailLot {
  /** Billed sq. ft. of the lot's selected slabs. */
  billedSqft: number;
  lotName: string;
  lotNumber: number;
  /** The agreed rates the lot shows, `[]` for an employee or an unpriced lot. */
  prices: string[];
  /** The lot's value; `null` for an employee. */
  revenue: number | null;
  slabCount: number;
}

/** One measurement row, in selection order. */
export interface SaleBookingDetailRow {
  actualHeight: string;
  actualLength: string;
  actualSqft: number;
  billedHeight: string;
  billedLength: string;
  billedSqft: number;
  lotNumber: number;
  slabCode: string;
}

/** One completed load of a booking. */
export interface SaleBookingDetailDispatch {
  billedSqft: number;
  dispatchedOn: string;
  dispatchNumber: string;
  /** The load's frozen value; `null` for an employee. */
  revenue: number | null;
  rows: SaleBookingDetailRow[];
  slabCount: number;
}

/** A draft's summary, `getBookingRecordSummary` / `bookingTotals`. */
export interface SaleBookingDetailSummary {
  actualSqft: number;
  allowance: number | null;
  /** Billed-weighted average rate; `null` for an employee. */
  averageRate: number | null;
  billedSqft: number;
  chargeableSqft: number;
  priced: boolean;
  /** `null` for an employee. */
  saleValue: number | null;
  slabCount: number;
}

/** The progress cells, `getBookingProgressSummary`. */
export interface SaleBookingDetailProgress {
  actualSqft: number;
  allowance: number | null;
  averageRate: number | null;
  billedSqft: number;
  chargeableSqft: number;
  dispatchedSlabs: number;
  dispatchedValue: number | null;
  priced: boolean;
  releasedSlabs: number;
  remainingActualSqft: number;
  remainingBilledSqft: number;
  remainingPriced: boolean;
  remainingSlabs: number;
  remainingValue: number | null;
  saleValue: number | null;
  totalSlabs: number;
}

/** The lot table and the measurement sheet of one draft. */
export interface SaleBookingDetailTables {
  lots: SaleBookingDetailLot[];
  rows: SaleBookingDetailRow[];
}

/** A pending rate change row; the proposal never carries its own rates, so this stays empty. */
export interface SaleBookingDetailReprice {
  currentRate: string | null;
  lotName: string;
  lotNumber: number;
  proposedRate: string | null;
}

/** The pending employee proposal and the diff the sheet renders. */
export interface SaleBookingDetailChange extends SaleBookingDetailTables {
  added: string[];
  bookedOn: string;
  bookedOnCurrent: string;
  current: SaleBookingDetailSummary;
  customerName: string;
  customerNameCurrent: string;
  notes: string;
  notesCurrent: string;
  proposed: SaleBookingDetailSummary;
  remeasured: string[];
  removed: string[];
  repriced: SaleBookingDetailReprice[];
  requestedAt: string;
  requestedByRole: "admin" | "employee";
}

/** The employee's dispatch request awaiting review. */
export interface SaleBookingDetailPendingDispatch extends SaleBookingDetailTables {
  requestedAt: string;
  requestedByMe: boolean;
  summary: SaleBookingDetailSummary;
}

export interface SaleBookingDetail {
  bookedOn: string;
  bookingId: string;
  bookingNumber: number;
  cancelledAt: string | null;
  customerName: string;
  dispatchCount: number;
  dispatches: SaleBookingDetailDispatch[];
  history: { approvedAt: string; approvedByRole: "admin" | "employee"; revision: number }[];
  notes: string;
  pendingChange: SaleBookingDetailChange | null;
  pendingDispatch: SaleBookingDetailPendingDispatch | null;
  progress: SaleBookingDetailProgress;
  readiness: { canDispatch: boolean; label: string };
  recordStatus: RecordStatus;
  remaining: SaleBookingDetailTables;
  revision: number;
  saleNumber: number | null;
  status: string;
}
