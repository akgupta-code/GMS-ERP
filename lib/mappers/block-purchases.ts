import "server-only";
import type { BlockPurchaseTableRow } from "@/types/block-purchases";

/** One row of `query_block_purchases`, as the RPC returns it. */
export interface BlockPurchaseTableReadRow {
  billed_quantity: string | null;
  block_code: string;
  block_position: number;
  can_delete: boolean;
  colour_name: string;
  group_total_count: number;
  marked: string;
  page: number;
  page_count: number;
  page_start: number;
  price: string | null;
  purchase_cost: string | null;
  purchase_id: string;
  purchase_number: number;
  quarry_name: string;
  received_height: string | null;
  received_length: string | null;
  received_width: string | null;
  status: string;
  total_count: number;
  unit: string;
  version: number;
}

/** The paged read's rows in the table's vocabulary; page metadata is read off the first row. */
export function mapBlockPurchaseRows(rows: BlockPurchaseTableReadRow[]): BlockPurchaseTableRow[] {
  return rows.map((row) => ({
    billedQuantity: row.billed_quantity,
    blockCode: row.block_code,
    blockPosition: row.block_position,
    canDelete: row.can_delete,
    colourName: row.colour_name,
    groupKey: `purchase:PUR-${row.purchase_number}`,
    groupTotalCount: row.group_total_count,
    marked: row.marked,
    price: row.price,
    purchaseCost: row.purchase_cost,
    purchaseId: row.purchase_id,
    purchaseNumber: row.purchase_number,
    quarryName: row.quarry_name,
    received:
      row.received_length === null || row.received_width === null || row.received_height === null
        ? null
        : {
            height: row.received_height,
            length: row.received_length,
            width: row.received_width,
          },
    status: row.status,
    unit: row.unit,
    version: row.version,
  }));
}
