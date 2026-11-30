import type { SaleBookingDetailDispatch, SaleBookingDetailLot } from "@/types/sale-booking-detail";

/** One measurement row of the sale detail sheet, in load then item order. */
export interface SaleDetailRow {
  actualHeight: string;
  actualLength: string;
  actualSqft: number;
  billedHeight: string;
  billedLength: string;
  billedSqft: number;
  lotNumber: number;
  slabCode: string;
}

/** The sale's summary figures, `operationSummary` / `getSalesTotals` over its load snapshots. */
export interface SaleDetail {
  actualSqft: number;
  /** Frozen allocated cost; `null` for an employee. */
  allocatedCost: number | null;
  allowance: number | null;
  /** Billed-weighted average rate; `null` for an employee. */
  averageRate: number | null;
  billedSqft: number;
  bookingNumber: number;
  chargeableSqft: number;
  customerName: string;
  difference: number;
  dispatches: SaleBookingDetailDispatch[];
  /** The lots in load order; the first is the record's "Inventory lot". */
  lots: { lotName: string; lotNumber: number }[];
  lotTotals: SaleBookingDetailLot[];
  /** Revenue less allocated cost; `null` for an employee. */
  net: number | null;
  notes: string;
  rows: SaleDetailRow[];
  saleId: string;
  saleNumber: number;
  /** The sale's frozen value; `null` for an employee. */
  saleValue: number | null;
  slabCount: number;
  soldOn: string;
}
