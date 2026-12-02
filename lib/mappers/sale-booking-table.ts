import "server-only";
import type { SaleBookingLotReference, SaleBookingTableRow } from "@/types/sale-bookings";

/** One row of `query_sale_bookings`, as the RPC returns it. */
export interface SaleBookingTableReadRow {
  allowance: string | null;
  average_rate: string | null;
  booked_on: string;
  booking_id: string;
  booking_number: number;
  can_delete: boolean;
  can_dispatch: boolean;
  can_edit: boolean;
  customer_name: string;
  dispatch_label: string;
  dispatched_slabs: number;
  /** True while a dispatch request waits on any booking, on this page or not. */
  has_pending_dispatch: boolean;
  material: string;
  pending_dispatch: boolean;
  priced: boolean;
  quantity: number;
  related_lots: { lot_name: string; lot_number: number }[];
  /** The balance's billed area as floating-point text. */
  remaining_billed: string;
  remaining_slabs: number;
  revision: number;
  status: string;
  total_count: number;
  total_slabs: number;
}

/** The paged read's rows in the table's vocabulary; `total_count` is read off the first row. */
export function mapSaleBookingTableRows(rows: SaleBookingTableReadRow[]): SaleBookingTableRow[] {
  return rows.map((row) => ({
    allowance: row.allowance,
    averageRate: row.average_rate,
    bookedOn: row.booked_on,
    bookingId: row.booking_id,
    canDelete: row.can_delete,
    canDispatch: row.can_dispatch,
    canEdit: row.can_edit,
    customerName: row.customer_name,
    dispatchedSlabs: row.dispatched_slabs,
    dispatchLabel: row.dispatch_label,
    id: `BKG-${row.booking_number}`,
    lots: row.related_lots.map(
      (lot): SaleBookingLotReference => ({
        code: `LOT-${lot.lot_number}`,
        name: lot.lot_name,
      })
    ),
    material: row.material,
    pendingDispatch: row.pending_dispatch,
    priced: row.priced,
    quantity: row.quantity,
    remainingBilledSqft: row.remaining_billed,
    remainingSlabs: row.remaining_slabs,
    revision: row.revision,
    status: row.status,
    totalSlabs: row.total_slabs,
  }));
}
