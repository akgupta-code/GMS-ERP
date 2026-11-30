import "server-only";
import type { PurchaseCreateInput } from "@/lib/validations/purchase-input";
import type { Purchase, PurchaseBlock } from "@/types/purchase";

export interface PurchaseReadRow {
  abbreviation: string;
  block_billed_quantity: string | null;
  block_code: string;
  block_id: string;
  block_position: number;
  block_price: string | null;
  block_serial: number;
  colour_id: string;
  colour_name: string;
  created_at: string;
  has_more: boolean;
  marked: string;
  notes: string;
  purchase_id: string;
  purchase_number: number;
  quarry_id: string;
  quarry_name: string;
  unit: "CBM" | "Lump sum";
  updated_at: string;
  version: number;
}

export function purchaseToPayload(input: PurchaseCreateInput) {
  return {
    colour_id: input.colourId,
    lines:
      input.unit === "CBM"
        ? input.lines.map((line) => ({ billed_quantity: line.billedQuantity, price: line.price }))
        : input.lines.map((line) => ({ price: line.price })),
    marked: input.marked,
    notes: input.notes,
    quarry_id: input.quarryId,
    unit: input.unit,
  };
}

/**
 * The list RPC returns one row per block in purchase order. Grouping here keeps the
 * API contract for a purchase with its blocks.
 */
export function groupPurchases(rows: PurchaseReadRow[]): {
  nextCursor: number | null;
  purchases: Purchase[];
} {
  const purchases = new Map<string, Purchase>();
  let hasMore = false;
  for (const row of rows) {
    hasMore = hasMore || row.has_more;
    let purchase = purchases.get(row.purchase_id);
    if (!purchase) {
      purchase = {
        abbreviation: row.abbreviation,
        blocks: [],
        colourId: row.colour_id,
        colourName: row.colour_name,
        createdAt: row.created_at,
        id: row.purchase_id,
        marked: row.marked,
        notes: row.notes,
        purchaseNumber: row.purchase_number,
        quarryId: row.quarry_id,
        quarryName: row.quarry_name,
        unit: row.unit,
        updatedAt: row.updated_at,
        version: row.version,
      };
      purchases.set(row.purchase_id, purchase);
    }
    const block: PurchaseBlock = {
      billedQuantity: row.block_billed_quantity,
      code: row.block_code,
      id: row.block_id,
      position: row.block_position,
      price: row.block_price,
      serial: row.block_serial,
    };
    purchase.blocks.push(block);
  }
  const list = [...purchases.values()];
  const last = list.at(-1)?.purchaseNumber ?? null;
  return { nextCursor: hasMore ? last : null, purchases: list };
}
