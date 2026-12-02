import "server-only";
import type { DressingCreateInput, DressingUpdateInput } from "@/lib/validations/dressing-input";
import type {
  DressingCut,
  DressingEntry,
  DressingFilterOptions,
  DressingLine,
  DressingPage,
  DressingTablePage,
} from "@/types/dressing";

interface DressingCutRow {
  applied_cost_per_cut: string | null;
  cut_id: string;
  cut_key: string;
  machine_id: string;
  machine_name: string;
}

interface DressingLineRow {
  height: string;
  length: string;
  piece_code: string;
  width: string;
}

export interface DressingReadRow {
  block_code: string;
  colour_name: string;
  created_at: string;
  cuts: DressingCutRow[];
  dressed_at: string;
  dressing_id: string;
  dressing_number: number;
  has_more: boolean;
  input_dressing_number: number | null;
  input_piece_code: string | null;
  lines: DressingLineRow[];
  notes: string;
  piece_sequence: number;
  quarry_name: string;
  updated_at: string;
  version: number;
}

export function dressingCode(dressingNumber: number): string {
  return `DRS-${dressingNumber}`;
}

export function dressingToPayload(input: DressingCreateInput | DressingUpdateInput) {
  return {
    block_code: input.blockCode ?? null,
    cuts: input.cuts.map((item) => ({ cut_key: item.cutKey, machine_id: item.machineId })),
    dressed_at: input.dressedAt,
    dressing_id: input.dressingId ?? null,
    lines: input.lines.map((item) => ({
      code: item.code ?? null,
      height: item.height,
      length: item.length,
      width: item.width,
    })),
    notes: input.notes,
    piece_code: input.pieceCode ?? null,
  };
}

function mapCut(row: DressingCutRow): DressingCut {
  return {
    appliedCostPerCut: row.applied_cost_per_cut,
    cutId: row.cut_id,
    cutKey: row.cut_key,
    machineId: row.machine_id,
    machineName: row.machine_name,
  };
}

function mapLine(row: DressingLineRow): DressingLine {
  return {
    height: row.height,
    length: row.length,
    pieceCode: row.piece_code,
    width: row.width,
  };
}

/**
 * The list RPC already returns one row per entry with its cuts and output revisions, so the
 * mapper only reshapes it into the factory record vocabulary.
 */
export function groupDressingEntries(rows: DressingReadRow[]): DressingPage {
  let hasMore = false;
  const entries: DressingEntry[] = rows.map((row) => {
    hasMore = hasMore || row.has_more;
    return {
      blockCode: row.block_code,
      colourName: row.colour_name,
      createdAt: row.created_at,
      cuts: row.cuts.map(mapCut),
      dressedAt: row.dressed_at,
      dressingCode: dressingCode(row.dressing_number),
      dressingNumber: row.dressing_number,
      id: row.dressing_id,
      inputDressingNumber: row.input_dressing_number,
      inputPieceCode: row.input_piece_code,
      lines: row.lines.map(mapLine),
      notes: row.notes,
      pieceSequence: row.piece_sequence,
      quarryName: row.quarry_name,
      updatedAt: row.updated_at,
      version: row.version,
    };
  });
  const last = entries.at(-1)?.dressingNumber ?? null;
  return { entries, nextCursor: hasMore ? last : null };
}

/** One `query_dressing_entries` row, with the calculated cells the table renders as decimal text. */
export interface DressingTableReadRow {
  can_delete: boolean;
  colour_name: string;
  cut_count: number;
  dressed_at: string;
  dressing_cost: string | null;
  dressing_id: string;
  dressing_number: number;
  input_code: string;
  input_height: string;
  input_length: string;
  input_volume: string;
  input_width: string;
  machine_names: string;
  output_count: number;
  output_volume: string;
  total_count: number;
  version: number;
  wastage: string;
  wastage_percent: string;
}

/** The table row in the client vocabulary; the formatters stay in the browser. */
export function mapDressingTableRows(rows: DressingTableReadRow[]): DressingTablePage {
  return {
    rows: rows.map((row) => ({
      canDelete: row.can_delete,
      colour: row.colour_name,
      cuts: row.cut_count,
      dressedAt: row.dressed_at,
      dressingCode: dressingCode(row.dressing_number),
      dressingCost: row.dressing_cost,
      dressingId: row.dressing_id,
      dressingNumber: row.dressing_number,
      inputCode: row.input_code,
      inputHeight: row.input_height,
      inputLength: row.input_length,
      inputVolume: row.input_volume,
      inputWidth: row.input_width,
      machines: row.machine_names,
      outputCount: row.output_count,
      outputVolume: row.output_volume,
      version: row.version,
      wastage: row.wastage,
      wastagePercent: row.wastage_percent,
    })),
    total: rows[0]?.total_count ?? 0,
  };
}

export interface DressingFilterOptionsReadRow {
  colours: string[];
  input_types: string[];
  machines: string[];
  quarries: string[];
}

export function mapDressingFilterOptions(row: DressingFilterOptionsReadRow): DressingFilterOptions {
  return {
    colours: row.colours,
    inputTypes: row.input_types,
    machines: row.machines,
    quarries: row.quarries,
  };
}
