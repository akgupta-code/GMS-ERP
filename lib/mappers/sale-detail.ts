import "server-only";
import {
  mapSaleBookingDetailTables,
  type SaleBookingDetailDispatchRow,
  type SaleBookingDetailLotRow,
} from "@/lib/mappers/sale-booking-detail";
import type { SaleBookingDetailDispatch } from "@/types/sale-booking-detail";
import type { SaleDetail } from "@/types/sale-detail";

/** One row of `get_sale_detail`, as the RPC returns it. */
export interface SaleDetailReadRow {
  actual_sqft: number;
  allocated_cost: number | null;
  allowance: number | null;
  average_rate: number | null;
  billed_sqft: number;
  booking_number: number;
  chargeable_sqft: number;
  customer_name: string;
  difference: number;
  dispatches: SaleBookingDetailDispatchRow[];
  lot_totals: SaleBookingDetailLotRow[];
  lots: { lot_name: string; lot_number: number }[];
  net: number | null;
  notes: string;
  rows: {
    actual_height: string;
    actual_length: string;
    actual_sqft: number;
    billed_height: string;
    billed_length: string;
    billed_sqft: number;
    lot_number: number;
    slab_code: string;
  }[];
  sale_id: string;
  sale_number: number;
  sale_value: number | null;
  slab_count: number;
  sold_on: string;
}

function mapDispatch(row: SaleBookingDetailDispatchRow): SaleBookingDetailDispatch {
  return {
    billedSqft: row.billed_sqft,
    dispatchedOn: row.dispatched_on,
    dispatchNumber: row.dispatch_number,
    revenue: row.revenue,
    rows: row.rows.map((item) => ({
      actualHeight: item.actual_height,
      actualLength: item.actual_length,
      actualSqft: item.actual_sqft,
      billedHeight: item.billed_height,
      billedLength: item.billed_length,
      billedSqft: item.billed_sqft,
      lotNumber: item.lot_number,
      slabCode: item.slab_code,
    })),
    slabCount: row.slab_count,
  };
}

export function mapSaleDetail(row: SaleDetailReadRow): SaleDetail {
  return {
    actualSqft: row.actual_sqft,
    allocatedCost: row.allocated_cost,
    allowance: row.allowance,
    averageRate: row.average_rate,
    billedSqft: row.billed_sqft,
    bookingNumber: row.booking_number,
    chargeableSqft: row.chargeable_sqft,
    customerName: row.customer_name,
    difference: row.difference,
    dispatches: row.dispatches.map(mapDispatch),
    lots: row.lots.map((lot) => ({ lotName: lot.lot_name, lotNumber: lot.lot_number })),
    lotTotals: mapSaleBookingDetailTables({ lots: row.lot_totals, rows: row.rows }).lots,
    net: row.net,
    notes: row.notes,
    rows: mapSaleBookingDetailTables({ lots: [], rows: row.rows }).rows,
    saleId: row.sale_id,
    saleNumber: row.sale_number,
    saleValue: row.sale_value,
    slabCount: row.slab_count,
    soldOn: row.sold_on,
  };
}
