import "server-only";
import { z } from "zod";
import { type DressingReadRow, groupDressingEntries } from "@/lib/mappers/dressing";
import { mapFactoryRecords } from "@/lib/mappers/factory-records";
import { groupPurchases, type PurchaseReadRow } from "@/lib/mappers/purchase";
import { groupReceipts, type ReceiptReadRow } from "@/lib/mappers/receipt";
import { groupSawingJobs, type SawingReadRow } from "@/lib/mappers/sawing";
import type { FactoryEditRow } from "@/types/factory-edit-record";
import type { FactoryFormContextInput } from "@/types/factory-form-context";

/** One `list_dressing` row: an entry with its cuts and output revisions. */
const dressingRowSchema = z.object({
  block_code: z.string(),
  colour_name: z.string(),
  created_at: z.string(),
  cuts: z.array(
    z.object({
      applied_cost_per_cut: z.string().nullable(),
      cut_id: z.string(),
      cut_key: z.string(),
      machine_id: z.string(),
      machine_name: z.string(),
    })
  ),
  dressed_at: z.string(),
  dressing_id: z.string(),
  dressing_number: z.number().int().positive(),
  has_more: z.boolean(),
  input_dressing_number: z.number().int().positive().nullable(),
  input_piece_code: z.string().nullable(),
  lines: z.array(
    z.object({
      height: z.string(),
      length: z.string(),
      piece_code: z.string(),
      width: z.string(),
    })
  ),
  notes: z.string(),
  piece_sequence: z.number().int().nonnegative(),
  quarry_name: z.string(),
  updated_at: z.string(),
  version: z.number().int().nonnegative(),
});

/** One `list_receipts` row: a receipt line with its block. */
const receiptRowSchema = z.object({
  block_code: z.string(),
  block_height: z.string(),
  block_id: z.string(),
  block_length: z.string(),
  block_position: z.number().int().nonnegative(),
  block_width: z.string(),
  carrier_id: z.string(),
  carrier_name: z.string(),
  created_at: z.string(),
  has_more: z.boolean(),
  notes: z.string(),
  quarry_id: z.string(),
  quarry_name: z.string(),
  receipt_id: z.string(),
  receipt_number: z.number().int().positive(),
  received_at: z.string(),
  transport_charge: z.string().nullable(),
  updated_at: z.string(),
  vehicle_no: z.string().nullish(),
  version: z.number().int().nonnegative(),
});

/** One `list_purchases` row: a block inside its purchase. */
const purchaseRowSchema = z.object({
  abbreviation: z.string(),
  block_billed_quantity: z.string().nullable(),
  block_code: z.string(),
  block_id: z.string(),
  block_position: z.number().int().nonnegative(),
  block_price: z.string().nullable(),
  block_serial: z.number().int().nonnegative(),
  colour_id: z.string(),
  colour_name: z.string(),
  created_at: z.string(),
  has_more: z.boolean(),
  marked: z.string(),
  notes: z.string(),
  purchase_id: z.string(),
  purchase_number: z.number().int().positive(),
  quarry_id: z.string(),
  quarry_name: z.string(),
  unit: z.enum(["CBM", "Lump sum"]),
  updated_at: z.string(),
  version: z.number().int().nonnegative(),
});

/** One `list_sawing` row: a job with its ranges and slabs (empty on a filtering row). */
const sawingRowSchema = z.object({
  applied_area_rate: z.string().nullable(),
  colour_name: z.string(),
  created_at: z.string(),
  cut_axis: z.string(),
  dressing_number: z.number().int().positive(),
  has_more: z.boolean(),
  kerf: z.string(),
  machine_id: z.string(),
  machine_name: z.string(),
  notes: z.string(),
  piece_code: z.string(),
  quarry_name: z.string(),
  ranges: z.array(
    z.object({ from: z.string(), length: z.string(), to: z.string(), width: z.string() })
  ),
  sawed_in: z.string(),
  sawed_out: z.string(),
  sawing_id: z.string(),
  sawing_number: z.number().int().positive(),
  slabs: z.array(
    z.object({
      base_cost: z.string().nullable(),
      code: z.string(),
      cost: z.string().nullable(),
      height: z.string(),
      height_override: z.boolean(),
      length: z.string(),
      length_override: z.boolean(),
      lot_code: z.string().nullable(),
      notes: z.string(),
      sawing_cost: z.string().nullable(),
      scrap_cost: z.string().nullable(),
      serial: z.number().int().positive(),
      slab_id: z.string(),
      /** The quarry id, on rows a form reads; a list row carries only the name. */
      quarry_id: z.uuid().optional(),
      stage: z.string(),
      status: z.string(),
      thickness: z.string(),
      thickness_override: z.boolean(),
      version: z.number().int().nonnegative(),
    })
  ),
  quarry_id: z.uuid().optional(),
  thickness: z.string(),
  updated_at: z.string(),
  version: z.number().int().nonnegative(),
});

/** The saved row an edit addresses: its code, its uuid and the version a save expects. */
const editRowSchema = z.object({
  can_edit: z.boolean(),
  reference: z.string(),
  target: z.object({
    expected_version: z.number().int().nonnegative(),
    record_id: z.uuid(),
  }),
});

export const formContextSchema = z.object({
  blocks: z.array(purchaseRowSchema).optional(),
  edit: editRowSchema.nullable().optional(),
  next_reference: z.string().optional(),
  pieces: z.array(dressingRowSchema).optional(),
  quarries: z
    .array(
      z.object({
        abbreviation: z.string(),
        opening_number: z.number().int().positive().nullable(),
        opening_year: z.number().int().nullable(),
        quarry_id: z.uuid(),
      })
    )
    .optional(),
  receiving: z.array(receiptRowSchema).optional(),
  sawing: z.array(sawingRowSchema).optional(),
});

export type FormContextResponse = z.infer<typeof formContextSchema>;

/** The edited row as the edit row the editor and its save work on. */
function mapEditRow(row: NonNullable<FormContextResponse["edit"]>): FactoryEditRow {
  return {
    canEdit: row.can_edit,
    reference: row.reference,
    target: {
      expectedVersion: row.target.expected_version,
      recordId: row.target.record_id,
    },
  };
}

/**
 * The form context one reference read returns, mapped through the list mappers so every row is the
 * `FactoryRecord` the layout produced from the full lists.
 */
export function mapFactoryFormContext(
  rows: FormContextResponse,
  options: { slabs?: boolean } = {}
): FactoryFormContextInput {
  const records = mapFactoryRecords(
    groupPurchases((rows.blocks ?? []) as PurchaseReadRow[]).purchases,
    groupReceipts((rows.receiving ?? []) as ReceiptReadRow[]).receipts,
    groupDressingEntries((rows.pieces ?? []) as DressingReadRow[]).entries,
    groupSawingJobs((rows.sawing ?? []) as SawingReadRow[]).jobs
  );
  return {
    ...(rows.edit ? { edit: mapEditRow(rows.edit) } : {}),
    ...(rows.next_reference === undefined ? {} : { nextReference: rows.next_reference }),
    ...(rows.quarries === undefined
      ? {}
      : {
          quarries: rows.quarries.map((quarry) => ({
            abbreviation: quarry.abbreviation,
            openingNumber:
              quarry.opening_number === null ? null : String(quarry.opening_number),
            openingYear: quarry.opening_year,
            quarryId: quarry.quarry_id,
          })),
        }),
    records: {
      ...(rows.blocks === undefined ? {} : { blocks: records.blocks }),
      ...(rows.pieces === undefined ? {} : { pieces: records.pieces }),
      ...(rows.receiving === undefined ? {} : { receiving: records.receipts }),
      ...(rows.sawing === undefined ? {} : { sawing: records.sawing }),
      ...(options.slabs ? { slabs: records.slabs } : {}),
    },
    // A re-dressing names the entry it consumes; the pieces rows the read returned are those
    // entries, so their codes and uuids travel back for the write.
    ...(rows.pieces === undefined
      ? {}
      : {
          writeIds: {
            dressing: rows.pieces.map((row) => ({
              code: `DRS-${row.dressing_number}`,
              id: row.dressing_id,
            })),
          },
        }),
  };
}
