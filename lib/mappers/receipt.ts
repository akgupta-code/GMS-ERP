import "server-only";
import type { ReceiptCreateInput, ReceiptUpdateInput } from "@/lib/validations/receipt-input";
import type { Receipt, ReceiptLine, ReceiptTableLine, ReceiptTableRow } from "@/types/receipt";

export interface ReceiptReadRow {
  block_code: string;
  block_height: string;
  block_id: string;
  block_length: string;
  block_position: number;
  block_width: string;
  carrier_id: string;
  carrier_name: string;
  created_at: string;
  has_more: boolean;
  notes: string;
  quarry_id: string;
  quarry_name: string;
  receipt_id: string;
  receipt_number: number;
  received_at: string;
  transport_charge: string | null;
  updated_at: string;
  vehicle_no?: string | null;
  version: number;
}

export function receiptToPayload(input: ReceiptCreateInput | ReceiptUpdateInput) {
  return {
    carrier_id: input.carrierId,
    lines: input.lines.map((item) => ({
      block_code: item.blockCode,
      height: item.height,
      length: item.length,
      width: item.width,
    })),
    notes: input.notes,
    quarry_id: input.quarryId,
    received_at: input.receivedAt,
    // An omitted key leaves the stored number alone on update (see the database migration).
    ...(input.vehicleNo === undefined ? {} : { vehicle_no: input.vehicleNo }),
  };
}

export function receiptCode(receiptNumber: number): string {
  return `RCV-${receiptNumber}`;
}

/**
 * The list RPC returns one row per receipt line in receipt order. Grouping here keeps the
 * API contract shaped like a receipt with its blocks.
 */
export function groupReceipts(rows: ReceiptReadRow[]): {
  nextCursor: number | null;
  receipts: Receipt[];
} {
  const receipts = new Map<string, Receipt>();
  let hasMore = false;
  for (const row of rows) {
    hasMore = hasMore || row.has_more;
    let receipt = receipts.get(row.receipt_id);
    if (!receipt) {
      receipt = {
        carrierId: row.carrier_id,
        carrierName: row.carrier_name,
        createdAt: row.created_at,
        id: row.receipt_id,
        lines: [],
        notes: row.notes,
        quarryId: row.quarry_id,
        quarryName: row.quarry_name,
        receiptNumber: row.receipt_number,
        receivedAt: row.received_at,
        transportCharge: row.transport_charge,
        updatedAt: row.updated_at,
        ...(row.vehicle_no === undefined ? {} : { vehicleNo: row.vehicle_no }),
        version: row.version,
      };
      receipts.set(row.receipt_id, receipt);
    }
    const line: ReceiptLine = {
      blockCode: row.block_code,
      height: row.block_height,
      length: row.block_length,
      width: row.block_width,
    };
    receipt.lines.push(line);
  }
  const list = [...receipts.values()];
  const last = list.at(-1)?.receiptNumber ?? null;
  return { nextCursor: hasMore ? last : null, receipts: list };
}

export interface ReceiptTableLineRow {
  block_code: string;
  height: string;
  length: string;
  width: string;
}

/** One row of `query_receipts`: the displayed cells plus the block lines the phone list reads. */
export interface ReceiptTableReadRow {
  block_codes: string[];
  can_delete: boolean;
  carrier_name: string;
  legacy_dimensions: boolean;
  lines: ReceiptTableLineRow[];
  material: string;
  quarry_name: string;
  receipt_id: string;
  receipt_number: number;
  received_at: string;
  total_count: number;
  transport_charge: string | null;
  vehicle_no: string | null;
  version: number;
  volume: string | null;
}

function mapTableLine(row: ReceiptTableLineRow): ReceiptTableLine {
  return {
    blockCode: row.block_code,
    height: row.height,
    length: row.length,
    width: row.width,
  };
}

/** The paged table read: `RCV-n` ids and the client vocabulary, cells left as the RPC computed them. */
export function mapReceiptTableRows(rows: ReceiptTableReadRow[]): ReceiptTableRow[] {
  return rows.map((row) => ({
    blockCodes: row.block_codes,
    canDelete: row.can_delete,
    carrierName: row.carrier_name,
    id: receiptCode(row.receipt_number),
    legacyDimensions: row.legacy_dimensions,
    lines: row.lines.map(mapTableLine),
    material: row.material,
    quarryName: row.quarry_name,
    receiptId: row.receipt_id,
    receivedAt: row.received_at,
    transportCharge: row.transport_charge,
    vehicleNo: row.vehicle_no,
    version: row.version,
    volume: row.volume,
  }));
}
