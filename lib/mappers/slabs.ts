import "server-only";
import type { SlabTableRow } from "@/types/slabs";

/** One row of `query_slabs`, as the RPC returns it. */
export interface SlabTableReadRow {
  colour_name: string;
  cost: string | null;
  lot_code: string | null;
  piece_code: string;
  quarry_name: string;
  /** The registry's held flag, the same value `isSlabReservedInRegistry` computes. */
  reserved: boolean;
  sawed_out: string;
  sawing_number: number;
  serial: number;
  slab_code: string;
  slab_height: string;
  slab_id: string;
  slab_length: string;
  stage: string;
  status: string;
  total_count: number;
}

/** The paged read's rows in the table's vocabulary; `total_count` is read off the first row. */
export function mapSlabTableRows(rows: SlabTableReadRow[]): SlabTableRow[] {
  return rows.map((row) => ({
    colourName: row.colour_name,
    cost: row.cost,
    createdOn: row.sawed_out,
    height: row.slab_height,
    id: row.slab_code,
    jobCode: `SAW-${row.sawing_number}`,
    length: row.slab_length,
    lotCode: row.lot_code,
    pieceCode: row.piece_code,
    quarryName: row.quarry_name,
    reserved: row.reserved,
    stage: row.stage,
    status: row.status,
  }));
}
