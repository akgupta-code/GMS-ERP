import type { FactoryDraft } from "@/lib/factory/factory-operations";
import type { AccessRole } from "@/lib/shell/access";

interface BookingRevision {
  approvedAt: string;
  approvedByRole: AccessRole;
  /** The superseded draft. The root keeps no snapshot of a revision, so it is absent there. */
  draft?: FactoryDraft;
  revision: number;
}

export interface SaleBooking {
  cancelledAt?: string;
  createdAt: string;
  dispatchedAt?: string;
  dispatches: BookingDispatch[];
  /** Undispatched selection; retained as released stock when a booking is cancelled. */
  draft: FactoryDraft;
  history: BookingRevision[];
  id: string;
  pendingChange?: {
    baseRevision: number;
    draft: FactoryDraft;
    requestedAt: string;
    requestedByRole: AccessRole;
  };
  /**
   * Root only: the load an employee asked to dispatch. The draft is the requested slabs; the rate map
   * is present only for a viewer who sees rates.
   */
  pendingDispatch?: {
    baseRevision: number;
    draft: FactoryDraft;
    requestedAt: string;
    /** The signed-in member made this request, so the sheet offers withdrawal. */
    requestedByMe: boolean;
  };
  /**
   * Root only, for a viewer without rates: whether each lot of the booking has an agreed rate. The
   * server sends this flag to every role; the amounts stay with the administrator.
   */
  pricedLots?: Record<string, boolean>;
  revision: number;
  saleId?: string;
  status: "Booked" | "Partially dispatched" | "Cancelled" | "Dispatched";
}

export interface BookingDispatch {
  date: string;
  draft: FactoryDraft;
  id: string;
  /** Original reference retained for finalized contractor ledgers after consolidation. */
  legacySaleId?: string;
  /** All loads of a booking share its permanent sale reference. */
  saleId: string;
}

export type BookingUnit = "cm" | "in";
