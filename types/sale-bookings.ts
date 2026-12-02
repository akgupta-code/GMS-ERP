import type { PageSize } from "@/lib/factory/data";
import type { FactoryWriteIds } from "@/types/factory-edit-record";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { SaleBooking as ClientSaleBooking } from "@/types/sale-booking";

/** Server-derived booking status. `Awaiting approval` is `pendingChange`, not a status. */
export type SaleBookingStatus = "Booked" | "Partially dispatched" | "Cancelled" | "Dispatched";

type SaleBookingMeasurementUnit = "in" | "cm";

export type SaleBookingRole = "admin" | "employee";

/** Inches as decimal text, areas as sq. ft. decimal text. Actual values are visible to every role. */
export interface SaleBookingSlab {
  actualHeight: string;
  actualLength: string;
  actualSqft: string;
  billedHeight: string;
  billedLength: string;
  billedSqft: string;
  lotId: string;
  position: number;
  slabCode: string;
  slabId: string;
}

/** A slab of a completed load. The rate and cost keys are absent for employees. */
export interface SaleBookingLoadSlab extends SaleBookingSlab {
  /** Administrator only. */
  agreedRatePerSqft?: string | null;
  /** Administrator only. */
  allocatedCost?: string;
}

interface SaleBookingLot {
  lotId: string;
  /** Empty when the lot is unnamed. */
  lotName: string;
  /** Formatted as `LOT-n` by the client. */
  lotNumber: number;
  /** Whether the booking's rate map holds an agreed rate for this lot. A flag, not an amount: every role. */
  priced: boolean;
}

/** A slab of a pending dispatch request. The rate is administrator-only and absent for employees. */
interface SaleBookingPendingDispatchSlab extends SaleBookingSlab {
  agreedRatePerSqft?: string;
}

/** The load an employee asked to dispatch, before an administrator approves or rejects it. */
export interface SaleBookingPendingDispatch {
  /** The saved revision the request was made on. */
  baseRevision: number;
  /** Administrator only; `null` for employees. */
  lotPrices: Record<string, string | null> | null;
  requestedAt: string;
  /** True when the signed-in member made the request; the sheet offers withdrawal on it. */
  requestedByMe: boolean;
  slabIds: string[];
  slabs: SaleBookingPendingDispatchSlab[];
}

export interface SaleBookingDispatch {
  /** `YYYY-MM-DD`. */
  dispatchedOn: string;
  /** `BKG-n-Dk`. */
  dispatchNumber: string;
  lotIds: string[];
  position: number;
  saleNumber: number | null;
  slabs: SaleBookingLoadSlab[];
}

/** An approval only; the superseded draft is not sent. */
interface SaleBookingRevision {
  approvedAt: string;
  approvedByRole: SaleBookingRole;
  /** The revision that the approval replaced. */
  revision: number;
}

/**
 * One booking in the list read shape. Money fields are exact decimal text, or `null` when the
 * caller is not an administrator. The pricing flags (`salePriced`, `remainingPriced`, each lot's
 * `priced`) are booleans for every role; `false` where the UI shows `Pending pricing`.
 */
export interface SaleBooking {
  actualSqft: string;
  allowance: string | null;
  averageRate: string | null;
  billedSqft: string;
  bookedOn: string;
  bookingNumber: number;
  cancelledAt: string | null;
  chargeableSqft: string;
  createdAt: string;
  customerId: string;
  customerName: string;
  dispatchedOn: string | null;
  dispatchedSlabs: number;
  dispatchedValue: string | null;
  dispatches: SaleBookingDispatch[];
  history: SaleBookingRevision[];
  id: string;
  lotIds: string[];
  /** Administrator only; `null` for employees. Keyed by lot id and includes removed lots. */
  lotPrices: Record<string, string | null> | null;
  lots: SaleBookingLot[];
  measurementUnit: SaleBookingMeasurementUnit;
  notes: string;
  pendingBaseRevision: number | null;
  pendingBookedOn: string | null;
  pendingChange: boolean;
  pendingCustomerId: string | null;
  pendingCustomerName: string | null;
  /** The pending dispatch request, or `null` when none. */
  pendingDispatch: SaleBookingPendingDispatch | null;
  pendingLotIds: string[];
  pendingMeasurementUnit: SaleBookingMeasurementUnit | null;
  pendingNotes: string | null;
  pendingRequestedAt: string | null;
  pendingRequestedByRole: SaleBookingRole | null;
  pendingSelection: SaleBookingSlab[];
  remainingActualSqft: string;
  remainingBilledSqft: string;
  remainingPriced: boolean;
  remainingSlabs: number;
  remainingValue: string | null;
  revision: number;
  /** The sale's frozen booked date, unit and notes, written at its first load; `null` without a sale. */
  saleBookedOn: string | null;
  saleMeasurementUnit: SaleBookingMeasurementUnit | null;
  saleNotes: string | null;
  saleNumber: number | null;
  salePriced: boolean;
  saleValue: string | null;
  selection: SaleBookingSlab[];
  status: SaleBookingStatus;
  totalSlabs: number;
}

/** A booking's lot reference, as the row returns it: the `LOT-n` code and its name. */
export interface SaleBookingLotReference {
  code: string;
  name: string;
}

/**
 * One row of the paged bookings read. The server derives the material, lot references, progress cells
 * and derived status, so the page render never walks the loaded bookings.
 */
export interface SaleBookingTableRow {
  /** `null` while the balance selection has an unmeasured row. */
  allowance: string | null;
  /** Billed-weighted average selling rate in ₹; `null` when the reader is not an admin. */
  averageRate: string | null;
  /** The booked date, `YYYY-MM-DD`. */
  bookedOn: string;
  /** The booking's uuid, which the delete route addresses. */
  bookingId: string;
  /** The administrator's leaf test, `app_private.sale_booking_delete_blocker`; the row menu reads it. */
  canDelete: boolean;
  /** The dispatch action's enabled state, `app_private.booking_dispatch_readiness`. */
  canDispatch: boolean;
  /** `canEditBooking`: active, with no change and no dispatch request waiting. */
  canEdit: boolean;
  customerName: string;
  dispatchedSlabs: number;
  /** The dispatch badge's word: `Ready`, `Needs pricing`, or the booking's own status. */
  dispatchLabel: string;
  /** The booking reference the row actions address, `BKG-n`. */
  id: string;
  /** The booking's lot references, balance lots first then each load's. */
  lots: SaleBookingLotReference[];
  /** The distinct colours of the booked slabs, in global slab order. */
  material: string;
  /** True when a dispatch request for this booking waits for review. */
  pendingDispatch: boolean;
  /** False when a selected lot has no agreed rate; the column then reads `Pending pricing`. */
  priced: boolean;
  /** The balance slab count while active, else the dispatched count. */
  quantity: number;
  /** The balance's billed area in sq. ft. as floating-point text, the phone list's area cell. */
  remainingBilledSqft: string;
  remainingSlabs: number;
  /** The booking's revision when the row was read; a delete sends it, and a changed booking is refused. */
  revision: number;
  /** `Awaiting approval` while a change or a dispatch request is pending. */
  status: string;
  totalSlabs: number;
}

/** One page of the bookings table: the rows and the count after every filter. */
export interface SaleBookingTablePage {
  /**
   * True while a dispatch request waits on any booking, on this page or not, so the page keeps
   * polling as the provider-backed table did.
   */
  pendingDispatch: boolean;
  rows: SaleBookingTableRow[];
  total: number;
}

export type SaleBookingTableSortKey = "date" | "id" | "material" | "party" | "status";

export interface SaleBookingTableParams {
  dir: "asc" | "desc" | null;
  facets: {
    colour: string[];
    customer: string[];
    pricing: string[];
    quarry: string[];
    /** The status tab, empty for `all`; `Active bookings` sends its three statuses. */
    status: string[];
  };
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  sort: SaleBookingTableSortKey | null;
  to: string | null;
}

/** The value lists the bookings filter sheet offers; `pricing` is empty for an employee. */
export interface SaleBookingFilterOptions {
  colours: string[];
  customers: string[];
  pricing: string[];
  quarries: string[];
}

/** Unfiltered totals of active bookings. Receivables and unpriced count are `null` for employees. */
export interface SaleBookingTotals {
  activeBookings: number;
  actualSqft: string;
  billedSqft: string;
  receivables: string | null;
  totalSlabs: number;
  unpricedBookings: number | null;
}

interface BookingCustomerContact {
  name: string;
  phones: string[];
}

/** The customer lookup for the booking form, readable by every active member. */
export interface BookingCustomer {
  agencyName: string;
  contacts: BookingCustomerContact[];
  customerId: string;
  customerType: "agent" | "direct";
  name: string;
}

/** What the booking form asks its bounded context read for. */
export interface SaleBookingFormContextParams {
  /** The booking being edited; null for a create. */
  bookingNumber: number | null;
  /** The lots a recovered draft names, which the context carries even when unavailable. */
  lotNumbers: readonly number[];
}

/**
 * One page row of `booking_lot_candidates`: a lot the picker may offer, with the server's own
 * available slab count and area. `lotCode` is the `LOT-n` code the draft and the chips store.
 */
export interface SaleBookingLotCandidate {
  /** The available members' area in sq. ft., `slabAreaSqFt` summed in doubles. */
  area: number;
  availableSlabs: number;
  /** The `LOT-n` code, which is the option value and the draft's lot id. */
  lotCode: string;
  lotNumber: number;
  /** The lot's material, `lotMaterial`. */
  material: string;
  name: string;
  reservedSlabs: number;
}

/** One member slab of a picked lot, `booking_lot_slabs`. */
export interface BookingLotSlab {
  code: string;
  /** Inches, exact decimal text with any override applied. */
  height: string;
  /** Inches, exact decimal text with any override applied. */
  length: string;
  /** Another active booking holds this slab; the edited booking's own slabs stay free. */
  reserved: boolean;
  slabId: string;
  status: string;
  /** Millimetres, exact decimal text with any override applied. */
  thickness: string;
}

/** One picked lot's member slabs, in `bookingSlabs` order (the lot member order reversed). */
export interface BookingLotSlabs {
  lotId: string;
  lotNumber: number;
  material: string;
  name: string;
  slabs: BookingLotSlab[];
}

/**
 * The booking form's or the dispatch form's small read: the booking itself (null for a create), the
 * records the form needs, the reservation flags its helpers read, and the write ids a save names.
 */
export interface SaleBookingFormContext {
  /** The edited or dispatched booking in the client shape; `null` for a create. */
  booking: ClientSaleBooking | null;
  context: FactoryFormContext;
  /**
   * The slab codes another active booking reserves, from the read's own slab rows. The edited
   * booking's own reservation is held aside, so its slabs do not appear here.
   */
  reservedSlabIds: string[];
  /**
   * The lot and slab codes the read returned and their uuids, so a save or a dispatch resolves no
   * provider index.
   */
  writeIds: FactoryWriteIds;
}

export interface SaleBookingSaved {
  bookingId: string;
  bookingNumber: number;
  pendingChange: boolean;
  revision: number;
}

export interface SaleBookingCancelled {
  bookingId: string;
  bookingNumber: number;
  revision: number;
  status: SaleBookingStatus;
}

export interface SaleBookingDispatched {
  bookingId: string;
  bookingNumber: number;
  dispatchNumber: string;
  revision: number;
  saleNumber: number;
  status: SaleBookingStatus;
}

/** The answer to recording or withdrawing a dispatch request: `pendingDispatch` is false once resolved. */
export interface SaleBookingDispatchRequested {
  bookingId: string;
  bookingNumber: number;
  pendingDispatch: boolean;
  revision: number;
}

/** The answer to approving or rejecting a dispatch request. Dispatch and sale are null after a rejection. */
export interface SaleBookingDispatchReviewed {
  bookingId: string;
  bookingNumber: number;
  dispatchNumber: string | null;
  revision: number;
  saleNumber: number | null;
  status: SaleBookingStatus;
}
