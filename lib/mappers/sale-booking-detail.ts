import "server-only";
import type { RecordStatus } from "@/lib/factory/data";
import type {
  SaleBookingDetail,
  SaleBookingDetailChange,
  SaleBookingDetailDispatch,
  SaleBookingDetailLot,
  SaleBookingDetailPendingDispatch,
  SaleBookingDetailProgress,
  SaleBookingDetailReprice,
  SaleBookingDetailRow,
  SaleBookingDetailSummary,
  SaleBookingDetailTables,
} from "@/types/sale-booking-detail";

export interface SaleBookingDetailSummaryRow {
  actual_sqft: number;
  allowance: number | null;
  average_rate: number | null;
  billed_sqft: number;
  chargeable_sqft: number;
  priced: boolean;
  sale_value: number | null;
  slab_count: number;
}

export interface SaleBookingDetailLotRow {
  billed_sqft: number;
  lot_name: string;
  lot_number: number;
  prices: string[];
  revenue: number | null;
  slab_count: number;
}

export interface SaleBookingDetailRowRow {
  actual_height: string;
  actual_length: string;
  actual_sqft: number;
  billed_height: string;
  billed_length: string;
  billed_sqft: number;
  lot_number: number;
  slab_code: string;
}

export interface SaleBookingDetailDispatchRow {
  billed_sqft: number;
  dispatch_number: string;
  dispatched_on: string;
  revenue: number | null;
  rows: SaleBookingDetailRowRow[];
  slab_count: number;
}

/** One row of `get_sale_booking_detail`, as the RPC returns it. */
export interface SaleBookingDetailReadRow {
  booked_on: string;
  booking_id: string;
  booking_number: number;
  cancelled_at: string | null;
  customer_name: string;
  dispatch_count: number;
  dispatches: SaleBookingDetailDispatchRow[];
  history: { approved_at: string; approved_by_role: "admin" | "employee"; revision: number }[];
  notes: string;
  pending_change: {
    added: string[];
    booked_on: string;
    booked_on_current: string;
    current: SaleBookingDetailSummaryRow;
    customer_name: string;
    customer_name_current: string;
    lots: SaleBookingDetailLotRow[];
    notes: string;
    notes_current: string;
    proposed: SaleBookingDetailSummaryRow;
    remeasured: string[];
    removed: string[];
    repriced: SaleBookingDetailRepriceRow[];
    requested_at: string;
    requested_by_role: "admin" | "employee";
    rows: SaleBookingDetailRowRow[];
  } | null;
  pending_dispatch: {
    lots: SaleBookingDetailLotRow[];
    requested_at: string;
    requested_by_me: boolean;
    rows: SaleBookingDetailRowRow[];
    summary: SaleBookingDetailSummaryRow;
  } | null;
  progress: {
    actual_sqft: number;
    allowance: number | null;
    average_rate: number | null;
    billed_sqft: number;
    chargeable_sqft: number;
    dispatched_slabs: number;
    dispatched_value: number | null;
    priced: boolean;
    released_slabs: number;
    remaining_actual_sqft: number;
    remaining_billed_sqft: number;
    remaining_priced: boolean;
    remaining_slabs: number;
    remaining_value: number | null;
    sale_value: number | null;
    total_slabs: number;
  };
  readiness: { can_dispatch: boolean; label: string };
  record_status: RecordStatus;
  remaining: { lots: SaleBookingDetailLotRow[]; rows: SaleBookingDetailRowRow[] };
  revision: number;
  sale_number: number | null;
  status: string;
}

function mapLot(row: SaleBookingDetailLotRow): SaleBookingDetailLot {
  return {
    billedSqft: row.billed_sqft,
    lotName: row.lot_name,
    lotNumber: row.lot_number,
    prices: row.prices,
    revenue: row.revenue,
    slabCount: row.slab_count,
  };
}

function mapRow(row: SaleBookingDetailRowRow): SaleBookingDetailRow {
  return {
    actualHeight: row.actual_height,
    actualLength: row.actual_length,
    actualSqft: row.actual_sqft,
    billedHeight: row.billed_height,
    billedLength: row.billed_length,
    billedSqft: row.billed_sqft,
    lotNumber: row.lot_number,
    slabCode: row.slab_code,
  };
}

export function mapSaleBookingDetailTables(tables: {
  lots: SaleBookingDetailLotRow[];
  rows: SaleBookingDetailRowRow[];
}): SaleBookingDetailTables {
  return { lots: tables.lots.map(mapLot), rows: tables.rows.map(mapRow) };
}

function mapSummary(row: SaleBookingDetailSummaryRow): SaleBookingDetailSummary {
  return {
    actualSqft: row.actual_sqft,
    allowance: row.allowance,
    averageRate: row.average_rate,
    billedSqft: row.billed_sqft,
    chargeableSqft: row.chargeable_sqft,
    priced: row.priced,
    saleValue: row.sale_value,
    slabCount: row.slab_count,
  };
}

function mapDispatch(row: SaleBookingDetailDispatchRow): SaleBookingDetailDispatch {
  return {
    billedSqft: row.billed_sqft,
    dispatchedOn: row.dispatched_on,
    dispatchNumber: row.dispatch_number,
    revenue: row.revenue,
    rows: row.rows.map(mapRow),
    slabCount: row.slab_count,
  };
}

function mapProgress(row: SaleBookingDetailReadRow["progress"]): SaleBookingDetailProgress {
  return {
    actualSqft: row.actual_sqft,
    allowance: row.allowance,
    averageRate: row.average_rate,
    billedSqft: row.billed_sqft,
    chargeableSqft: row.chargeable_sqft,
    dispatchedSlabs: row.dispatched_slabs,
    dispatchedValue: row.dispatched_value,
    priced: row.priced,
    releasedSlabs: row.released_slabs,
    remainingActualSqft: row.remaining_actual_sqft,
    remainingBilledSqft: row.remaining_billed_sqft,
    remainingPriced: row.remaining_priced,
    remainingSlabs: row.remaining_slabs,
    remainingValue: row.remaining_value,
    saleValue: row.sale_value,
    totalSlabs: row.total_slabs,
  };
}

interface SaleBookingDetailRepriceRow {
  current_rate: string | null;
  lot_name: string;
  lot_number: number;
  proposed_rate: string | null;
}

function mapReprice(row: SaleBookingDetailRepriceRow): SaleBookingDetailReprice {
  return {
    currentRate: row.current_rate,
    lotName: row.lot_name,
    lotNumber: row.lot_number,
    proposedRate: row.proposed_rate,
  };
}

function mapChange(
  row: NonNullable<SaleBookingDetailReadRow["pending_change"]>
): SaleBookingDetailChange {
  return {
    ...mapSaleBookingDetailTables(row),
    added: row.added,
    bookedOn: row.booked_on,
    bookedOnCurrent: row.booked_on_current,
    current: mapSummary(row.current),
    customerName: row.customer_name,
    customerNameCurrent: row.customer_name_current,
    notes: row.notes,
    notesCurrent: row.notes_current,
    proposed: mapSummary(row.proposed),
    remeasured: row.remeasured,
    removed: row.removed,
    repriced: row.repriced.map(mapReprice),
    requestedAt: row.requested_at,
    requestedByRole: row.requested_by_role,
  };
}

function mapPendingDispatch(
  row: NonNullable<SaleBookingDetailReadRow["pending_dispatch"]>
): SaleBookingDetailPendingDispatch {
  return {
    ...mapSaleBookingDetailTables(row),
    requestedAt: row.requested_at,
    requestedByMe: row.requested_by_me,
    summary: mapSummary(row.summary),
  };
}

export function mapSaleBookingDetail(row: SaleBookingDetailReadRow): SaleBookingDetail {
  return {
    bookedOn: row.booked_on,
    bookingId: row.booking_id,
    bookingNumber: row.booking_number,
    cancelledAt: row.cancelled_at,
    customerName: row.customer_name,
    dispatchCount: row.dispatch_count,
    dispatches: row.dispatches.map(mapDispatch),
    history: row.history.map((entry) => ({
      approvedAt: entry.approved_at,
      approvedByRole: entry.approved_by_role,
      revision: entry.revision,
    })),
    notes: row.notes,
    pendingChange: row.pending_change === null ? null : mapChange(row.pending_change),
    pendingDispatch:
      row.pending_dispatch === null ? null : mapPendingDispatch(row.pending_dispatch),
    progress: mapProgress(row.progress),
    readiness: { canDispatch: row.readiness.can_dispatch, label: row.readiness.label },
    recordStatus: row.record_status,
    remaining: mapSaleBookingDetailTables(row.remaining),
    revision: row.revision,
    saleNumber: row.sale_number,
    status: row.status,
  };
}
