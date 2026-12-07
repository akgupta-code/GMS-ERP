import "server-only";
import { z } from "zod";
import type { PurchaseCreateInput, PurchaseUpdateInput } from "@/lib/validations/purchase-input";
import type { Purchase, PurchaseBlock, PurchaseEdit } from "@/types/purchase";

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

export function purchaseUpdateToPayload(input: PurchaseUpdateInput) {
  return {
    blocks:
      input.unit === "CBM"
        ? input.blocks.map((block) => ({
            billed_quantity: block.billedQuantity,
            code: block.blockCode,
            price: block.price,
          }))
        : input.blocks.map((block) => ({ code: block.blockCode, price: block.price })),
    colour_id: input.colourId,
    marked: input.marked,
    notes: input.notes,
    unit: input.unit,
  };
}

const purchaseEditRowSchema = z.object({
  blocks: z.array(
    z.object({
      billed_quantity: z.string().nullable(),
      code: z.string(),
      price: z.string(),
    })
  ),
  colour_id: z.uuid(),
  colour_name: z.string(),
  marked: z.string(),
  notes: z.string(),
  purchase_id: z.uuid(),
  purchase_number: z.number().int(),
  quarry_id: z.uuid(),
  quarry_name: z.string(),
  unit: z.enum(["CBM", "Lump sum"]),
  version: z.number().int(),
});

/** The edit read's row, or null when the database returned an unexpected shape. */
export function purchaseEditFromRow(row: unknown): PurchaseEdit | null {
  const parsed = purchaseEditRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const purchase = parsed.data;
  return {
    blocks: purchase.blocks.map((block) => ({
      billedQuantity: block.billed_quantity,
      code: block.code,
      price: block.price,
    })),
    colourId: purchase.colour_id,
    colourName: purchase.colour_name,
    id: purchase.purchase_id,
    marked: purchase.marked,
    notes: purchase.notes,
    purchaseNumber: purchase.purchase_number,
    quarryId: purchase.quarry_id,
    quarryName: purchase.quarry_name,
    unit: purchase.unit,
    version: purchase.version,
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
