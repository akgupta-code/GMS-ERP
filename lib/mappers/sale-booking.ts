import "server-only";
import type { SaleBookingDraftInput } from "@/lib/validations/sale-booking-input";
import type {
  BookingCustomer,
  BookingLotSlabs,
  SaleBooking,
  SaleBookingCancelled,
  SaleBookingDispatch,
  SaleBookingDispatched,
  SaleBookingDispatchRequested,
  SaleBookingDispatchReviewed,
  SaleBookingLoadSlab,
  SaleBookingLotCandidate,
  SaleBookingPendingDispatch,
  SaleBookingRole,
  SaleBookingSaved,
  SaleBookingSlab,
  SaleBookingStatus,
  SaleBookingTotals,
} from "@/types/sale-bookings";

// Numeric columns arrive from PostgREST as JSON numbers; the client receives exact decimal text.
type DecimalValue = number | string;

interface SlabRow {
  actual_height: string;
  actual_length: string;
  actual_sqft: string;
  billed_height: string;
  billed_length: string;
  billed_sqft: string;
  lot_id: string;
  position: number;
  slab_code: string;
  slab_id: string;
}

interface LoadSlabRow extends SlabRow {
  agreed_rate_per_sqft?: string | null;
  allocated_cost?: string;
}

interface PendingSlabRow extends SlabRow {
  agreed_rate_per_sqft?: string;
}

/** One pending dispatch request: the ordered slabs and, for an administrator, their rates. */
interface PendingDispatchRow {
  base_revision: number;
  lot_prices: Record<string, string | null> | null;
  requested_at: string;
  requested_by_me: boolean;
  slab_ids: string[];
  slabs: PendingSlabRow[];
}

interface DispatchRow {
  dispatch_number: string;
  dispatched_on: string;
  lot_ids: string[];
  position: number;
  sale_number: number | null;
  slabs: LoadSlabRow[];
}

interface LotRow {
  lot_id: string;
  lot_name: string;
  lot_number: number;
  priced: boolean;
}

interface HistoryRow {
  approved_at: string;
  approved_by_role: SaleBookingRole;
  revision: number;
}

/** One row of `list_sale_bookings` and `get_sale_booking`. */
export interface SaleBookingReadRow {
  actual_sqft: DecimalValue;
  allowance: DecimalValue | null;
  average_rate: DecimalValue | null;
  billed_sqft: DecimalValue;
  booked_on: string;
  booking_id: string;
  booking_number: number;
  cancelled_at: string | null;
  chargeable_sqft: DecimalValue;
  created_at: string;
  customer_id: string;
  customer_name: string;
  dispatched_on: string | null;
  dispatched_slabs: number;
  dispatched_value: DecimalValue | null;
  dispatches: DispatchRow[];
  has_more?: boolean;
  history: HistoryRow[];
  lot_ids: string[];
  lot_prices: Record<string, string | null> | null;
  lots: LotRow[];
  measurement_unit: SaleBooking["measurementUnit"];
  notes: string;
  pending_base_revision: number | null;
  pending_booked_on: string | null;
  pending_change: boolean;
  pending_customer_id: string | null;
  pending_customer_name: string | null;
  pending_dispatch: PendingDispatchRow | null;
  pending_lot_ids: string[];
  pending_measurement_unit: SaleBooking["measurementUnit"] | null;
  pending_notes: string | null;
  pending_requested_at: string | null;
  pending_requested_by_role: SaleBookingRole | null;
  pending_selection: SlabRow[];
  remaining_actual_sqft: DecimalValue;
  remaining_billed_sqft: DecimalValue;
  remaining_priced: boolean;
  remaining_slabs: number;
  remaining_value: DecimalValue | null;
  revision: number;
  sale_booked_on: string | null;
  sale_measurement_unit: SaleBooking["measurementUnit"] | null;
  sale_notes: string | null;
  sale_number: number | null;
  sale_priced: boolean;
  sale_value: DecimalValue | null;
  selection: SlabRow[];
  status: SaleBookingStatus;
  total_slabs: number;
}

/** One row of `get_sale_booking_totals`. */
export interface SaleBookingTotalsRow {
  active_bookings: number;
  actual_sqft: DecimalValue;
  billed_sqft: DecimalValue;
  receivables: DecimalValue | null;
  total_slabs: number;
  unpriced_bookings: number | null;
}

/** One row of `list_booking_customers`. */
export interface BookingCustomerRow {
  agency_name: string;
  contacts: { name: string; phones: string[] }[];
  customer_id: string;
  customer_type: BookingCustomer["customerType"];
  name: string;
}

/** The write RPCs' result rows, in snake_case. */
export interface SaleBookingWriteRow {
  booking_id: string;
  booking_number: number;
  dispatch_number?: string;
  pending_change?: boolean;
  pending_dispatch?: boolean;
  revision: number;
  sale_number?: number;
  status?: SaleBookingStatus;
}

/**
 * Builds the `save_sale_booking` payload. Only the draft's stored fields travel; the database derives
 * every area, total, revenue, cost and reference, and it ignores lot prices for an employee.
 */
export function saleBookingDraftToPayload(input: SaleBookingDraftInput) {
  return {
    booked_on: input.bookedOn,
    customer_id: input.customerId,
    lines: input.lines.map((line) => ({
      actual_height: line.actualHeight,
      actual_length: line.actualLength,
      billed_height: line.billedHeight,
      billed_length: line.billedLength,
      lot_id: line.lotId,
      slab_id: line.slabId,
    })),
    lot_ids: input.lotIds,
    lot_prices: input.lotPrices,
    measurement_unit: input.measurementUnit,
    notes: input.notes,
    selected_slab_ids: input.selectedSlabIds,
  };
}

function decimalText(value: DecimalValue): string {
  return String(value);
}

function nullableDecimalText(value: DecimalValue | null): string | null {
  return value === null ? null : String(value);
}

function mapSlab(row: SlabRow): SaleBookingSlab {
  return {
    actualHeight: row.actual_height,
    actualLength: row.actual_length,
    actualSqft: row.actual_sqft,
    billedHeight: row.billed_height,
    billedLength: row.billed_length,
    billedSqft: row.billed_sqft,
    lotId: row.lot_id,
    position: row.position,
    slabCode: row.slab_code,
    slabId: row.slab_id,
  };
}

/** The rate and cost keys are absent in the JSON for an employee, so they stay `undefined` here. */
function mapLoadSlab(row: LoadSlabRow): SaleBookingLoadSlab {
  return {
    ...mapSlab(row),
    agreedRatePerSqft: row.agreed_rate_per_sqft,
    allocatedCost: row.allocated_cost,
  };
}

function mapDispatch(row: DispatchRow): SaleBookingDispatch {
  return {
    dispatchedOn: row.dispatched_on,
    dispatchNumber: row.dispatch_number,
    lotIds: row.lot_ids,
    position: row.position,
    saleNumber: row.sale_number,
    slabs: row.slabs.map(mapLoadSlab),
  };
}

function isSaleBookingRow(row: SaleBookingReadRow): boolean {
  return (
    typeof row.booking_id === "string" &&
    Number.isSafeInteger(row.booking_number) &&
    Number.isSafeInteger(row.revision) &&
    typeof row.status === "string" &&
    typeof row.sale_priced === "boolean" &&
    typeof row.remaining_priced === "boolean" &&
    row.lots.every((lot) => typeof lot.priced === "boolean") &&
    isPendingDispatch(row.pending_dispatch)
  );
}

/** `null` when there is no request; a malformed object makes the whole read a server error. */
function isPendingDispatch(value: PendingDispatchRow | null): boolean {
  if (value === null) return true;
  return (
    Number.isSafeInteger(value.base_revision) &&
    typeof value.requested_at === "string" &&
    typeof value.requested_by_me === "boolean" &&
    Array.isArray(value.slab_ids) &&
    Array.isArray(value.slabs) &&
    (value.lot_prices === null || typeof value.lot_prices === "object")
  );
}

function mapPendingDispatch(row: PendingDispatchRow | null): SaleBookingPendingDispatch | null {
  if (row === null) return null;
  return {
    baseRevision: row.base_revision,
    lotPrices: row.lot_prices,
    requestedAt: row.requested_at,
    requestedByMe: row.requested_by_me,
    slabIds: row.slab_ids,
    slabs: row.slabs.map((slab) => ({
      ...mapSlab(slab),
      agreedRatePerSqft: slab.agreed_rate_per_sqft,
    })),
  };
}

function toSaleBooking(row: SaleBookingReadRow): SaleBooking {
  return {
    actualSqft: decimalText(row.actual_sqft),
    allowance: nullableDecimalText(row.allowance),
    averageRate: nullableDecimalText(row.average_rate),
    billedSqft: decimalText(row.billed_sqft),
    bookedOn: row.booked_on,
    bookingNumber: row.booking_number,
    cancelledAt: row.cancelled_at,
    chargeableSqft: decimalText(row.chargeable_sqft),
    createdAt: row.created_at,
    customerId: row.customer_id,
    customerName: row.customer_name,
    dispatchedOn: row.dispatched_on,
    dispatchedSlabs: row.dispatched_slabs,
    dispatchedValue: nullableDecimalText(row.dispatched_value),
    dispatches: row.dispatches.map(mapDispatch),
    history: row.history.map((item) => ({
      approvedAt: item.approved_at,
      approvedByRole: item.approved_by_role,
      revision: item.revision,
    })),
    id: row.booking_id,
    lotIds: row.lot_ids,
    lotPrices: row.lot_prices,
    lots: row.lots.map((lot) => ({
      lotId: lot.lot_id,
      lotName: lot.lot_name,
      lotNumber: lot.lot_number,
      priced: lot.priced,
    })),
    measurementUnit: row.measurement_unit,
    notes: row.notes,
    pendingBaseRevision: row.pending_base_revision,
    pendingBookedOn: row.pending_booked_on,
    pendingChange: row.pending_change,
    pendingCustomerId: row.pending_customer_id,
    pendingCustomerName: row.pending_customer_name,
    pendingDispatch: mapPendingDispatch(row.pending_dispatch),
    pendingLotIds: row.pending_lot_ids,
    pendingMeasurementUnit: row.pending_measurement_unit,
    pendingNotes: row.pending_notes,
    pendingRequestedAt: row.pending_requested_at,
    pendingRequestedByRole: row.pending_requested_by_role,
    pendingSelection: row.pending_selection.map(mapSlab),
    remainingActualSqft: decimalText(row.remaining_actual_sqft),
    remainingBilledSqft: decimalText(row.remaining_billed_sqft),
    remainingPriced: row.remaining_priced,
    remainingSlabs: row.remaining_slabs,
    remainingValue: nullableDecimalText(row.remaining_value),
    revision: row.revision,
    saleBookedOn: row.sale_booked_on,
    saleMeasurementUnit: row.sale_measurement_unit,
    saleNotes: row.sale_notes,
    saleNumber: row.sale_number,
    salePriced: row.sale_priced,
    saleValue: nullableDecimalText(row.sale_value),
    selection: row.selection.map(mapSlab),
    status: row.status,
    totalSlabs: row.total_slabs,
  };
}

export function toSaleBookingOne(row: SaleBookingReadRow | undefined): SaleBooking | null {
  if (!(row && isSaleBookingRow(row))) return null;
  return toSaleBooking(row);
}

export function toSaleBookingTotals(
  row: SaleBookingTotalsRow | undefined
): SaleBookingTotals | null {
  if (!(row && Number.isSafeInteger(row.active_bookings))) return null;
  return {
    activeBookings: row.active_bookings,
    actualSqft: decimalText(row.actual_sqft),
    billedSqft: decimalText(row.billed_sqft),
    receivables: nullableDecimalText(row.receivables),
    totalSlabs: row.total_slabs,
    unpricedBookings: row.unpriced_bookings,
  };
}

export function toBookingCustomers(rows: BookingCustomerRow[]): BookingCustomer[] {
  return rows.map((row) => ({
    agencyName: row.agency_name,
    contacts: row.contacts.map((contact) => ({ name: contact.name, phones: contact.phones })),
    customerId: row.customer_id,
    customerType: row.customer_type,
    name: row.name,
  }));
}

/** One row of `booking_lot_candidates`: a lot the picker offers, with the server's figures. */
export interface SaleBookingLotCandidateRow {
  available_area_sqft: string;
  available_slabs: number;
  lot_id: string;
  lot_number: number;
  material: string;
  name: string;
  reserved_slabs: number;
  total_count: number;
}

/**
 * One picker page: the rows in the read's order and the search's total. `available_area_sqft` is
 * double text, so `Number` gives back the double the server summed.
 */
export function mapSaleBookingLotCandidates(
  rows: SaleBookingLotCandidateRow[]
): { rows: SaleBookingLotCandidate[]; total: number } | null {
  const candidates: SaleBookingLotCandidate[] = [];
  for (const row of rows) {
    const area = Number(row.available_area_sqft);
    if (!Number.isFinite(area)) return null;
    candidates.push({
      area,
      availableSlabs: row.available_slabs,
      lotCode: `LOT-${row.lot_number}`,
      lotNumber: row.lot_number,
      material: row.material,
      name: row.name,
      reservedSlabs: row.reserved_slabs,
    });
  }
  return { rows: candidates, total: rows[0]?.total_count ?? 0 };
}

/** One picked lot's members, as `booking_lot_slabs` returns them. */
export interface BookingLotSlabsRow {
  lot_id: string;
  lot_number: number;
  material: string;
  name: string;
  slabs: {
    code: string;
    height: string;
    length: string;
    reserved: boolean;
    slab_id: string;
    status: string;
    thickness: string;
  }[];
}

/** The members in the read's own order (`bookingSlabs` order), with their reservation flags. */
export function toBookingLotSlabs(row: BookingLotSlabsRow): BookingLotSlabs {
  return {
    lotId: row.lot_id,
    lotNumber: row.lot_number,
    material: row.material,
    name: row.name,
    slabs: row.slabs.map((slab) => ({
      code: slab.code,
      height: slab.height,
      length: slab.length,
      reserved: slab.reserved,
      slabId: slab.slab_id,
      status: slab.status,
      thickness: slab.thickness,
    })),
  };
}

export function toSaleBookingSaved(row: SaleBookingWriteRow | undefined): SaleBookingSaved | null {
  if (!(row && Number.isSafeInteger(row.booking_number) && typeof row.booking_id === "string")) {
    return null;
  }
  return {
    bookingId: row.booking_id,
    bookingNumber: row.booking_number,
    pendingChange: row.pending_change === true,
    revision: row.revision,
  };
}

export function toSaleBookingCancelled(
  row: SaleBookingWriteRow | undefined
): SaleBookingCancelled | null {
  if (!(row && Number.isSafeInteger(row.booking_number) && row.status)) return null;
  return {
    bookingId: row.booking_id,
    bookingNumber: row.booking_number,
    revision: row.revision,
    status: row.status,
  };
}

export function toSaleBookingDispatched(
  row: SaleBookingWriteRow | undefined
): SaleBookingDispatched | null {
  const saleNumber = row?.sale_number;
  if (
    !(
      row &&
      Number.isSafeInteger(row.booking_number) &&
      row.status &&
      typeof row.dispatch_number === "string" &&
      typeof saleNumber === "number" &&
      Number.isSafeInteger(saleNumber)
    )
  ) {
    return null;
  }
  return {
    bookingId: row.booking_id,
    bookingNumber: row.booking_number,
    dispatchNumber: row.dispatch_number,
    revision: row.revision,
    saleNumber,
    status: row.status,
  };
}

/** Recording or withdrawing a request; `pendingDispatch` says which state the booking is in now. */
export function toSaleBookingDispatchRequested(
  row: SaleBookingWriteRow | undefined
): SaleBookingDispatchRequested | null {
  if (
    !(
      row &&
      typeof row.booking_id === "string" &&
      Number.isSafeInteger(row.booking_number) &&
      Number.isSafeInteger(row.revision) &&
      typeof row.pending_dispatch === "boolean"
    )
  ) {
    return null;
  }
  return {
    bookingId: row.booking_id,
    bookingNumber: row.booking_number,
    pendingDispatch: row.pending_dispatch,
    revision: row.revision,
  };
}

/** Approving or rejecting a request; a rejection carries no dispatch or sale. */
export function toSaleBookingDispatchReviewed(
  row: SaleBookingWriteRow | undefined
): SaleBookingDispatchReviewed | null {
  const saleNumber = row?.sale_number;
  if (
    !(
      row &&
      typeof row.booking_id === "string" &&
      Number.isSafeInteger(row.booking_number) &&
      row.status
    )
  ) {
    return null;
  }
  return {
    bookingId: row.booking_id,
    bookingNumber: row.booking_number,
    dispatchNumber: typeof row.dispatch_number === "string" ? row.dispatch_number : null,
    revision: row.revision,
    saleNumber:
      typeof saleNumber === "number" && Number.isSafeInteger(saleNumber) ? saleNumber : null,
    status: row.status,
  };
}
