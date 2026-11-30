import "server-only";
import type { SaleTableRow } from "@/types/sales";

/** One row of `query_sales`, as the RPC returns it. */
export interface SaleTableReadRow {
  actual_sqft: string;
  billed_sqft: string;
  booking_code: string;
  difference: string;
  item_count: number;
  lot_codes: string[];
  material: string;
  net: string | null;
  party: string;
  price: string | null;
  revenue: string | null;
  sale_number: number;
  sold_on: string;
  total_count: number;
}

/** The paged read's rows in the table's vocabulary; `total_count` is read off the first row. */
export function mapSaleTableRows(rows: SaleTableReadRow[]): SaleTableRow[] {
  return rows.map((row) => ({
    actualSqft: row.actual_sqft,
    billedSqft: row.billed_sqft,
    bookingCode: row.booking_code,
    difference: row.difference,
    id: `SAL-${row.sale_number}`,
    itemCount: row.item_count,
    lotCodes: row.lot_codes,
    material: row.material,
    net: row.net,
    party: row.party,
    price: row.price,
    revenue: row.revenue,
    soldOn: row.sold_on,
  }));
}
