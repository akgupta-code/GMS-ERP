import "server-only";
import type { DressingDetail } from "@/types/dressing";
import type { SawingDetail } from "@/types/sawing";
import type { SlabDetail, SlabDetailStatus } from "@/types/slabs";

interface DetailDimensionsRow {
  height: string;
  length: string;
  width: string;
}

export interface DressingDetailRow {
  cuts: { cost: string | null; count: number; machine: string }[];
  dressed_at: string;
  dressed_volume: string;
  dressing_cost: string | null;
  id: string;
  input_dimensions: DetailDimensionsRow | null;
  input_dressing: string | null;
  input_piece: string | null;
  input_volume: string;
  notes: string;
  original_dimensions: DetailDimensionsRow | null;
  original_volume: string;
  outputs: { code: string; height: string; length: string; width: string }[];
  parent_block: string;
  wastage: string;
  wastage_percent: string;
}

/** `get_dressing_detail`'s body in the client vocabulary; the formatters stay in the browser. */
export function mapDressingDetail(row: DressingDetailRow): DressingDetail {
  return {
    cuts: row.cuts.map((cut) => ({
      cost: cut.cost,
      count: cut.count,
      machine: cut.machine,
    })),
    dressedAt: row.dressed_at,
    dressedVolume: row.dressed_volume,
    dressingCost: row.dressing_cost,
    id: row.id,
    inputDimensions: row.input_dimensions,
    inputDressing: row.input_dressing,
    inputPiece: row.input_piece,
    inputVolume: row.input_volume,
    notes: row.notes,
    originalDimensions: row.original_dimensions,
    originalVolume: row.original_volume,
    outputs: row.outputs.map((output) => ({
      code: output.code,
      height: output.height,
      length: output.length,
      width: output.width,
    })),
    parentBlock: row.parent_block,
    wastage: row.wastage,
    wastagePercent: row.wastage_percent,
  };
}

export interface SawingDetailRow {
  block_dimensions: DetailDimensionsRow;
  dimensional_wastage: string;
  hours: string | null;
  id: string;
  ideal_count: number;
  input_volume: string;
  kerf: string;
  machine: string;
  notes: string;
  other_loss: string;
  output_area: string;
  output_volume: string;
  piece: string;
  ranges: { from: string; height: string; length: string; to: string }[];
  sawed_in: string;
  sawed_out: string;
  sawing_cost: string | null;
  sawing_tariff: string | null;
  slab_codes: string[];
  slab_count: number;
  source_height_in: string;
  source_length_in: string;
  thickness: string;
  wastage: string;
}

/** `get_sawing_detail`'s body in the client vocabulary. */
export function mapSawingDetail(row: SawingDetailRow): SawingDetail {
  return {
    blockDimensions: row.block_dimensions,
    dimensionalWastage: row.dimensional_wastage,
    hours: row.hours,
    id: row.id,
    idealCount: row.ideal_count,
    inputVolume: row.input_volume,
    kerf: row.kerf,
    machine: row.machine,
    notes: row.notes,
    otherLoss: row.other_loss,
    outputArea: row.output_area,
    outputVolume: row.output_volume,
    piece: row.piece,
    ranges: row.ranges.map((range) => ({
      from: range.from,
      height: range.height,
      length: range.length,
      to: range.to,
    })),
    sawedIn: row.sawed_in,
    sawedOut: row.sawed_out,
    sawingCost: row.sawing_cost,
    sawingTariff: row.sawing_tariff,
    slabCodes: row.slab_codes,
    slabCount: row.slab_count,
    sourceHeightIn: row.source_height_in,
    sourceLengthIn: row.source_length_in,
    thickness: row.thickness,
    wastage: row.wastage,
  };
}

export interface SlabDetailRow {
  area: string;
  cost: string | null;
  dimensional_wastage: string;
  full_face_volume: string;
  height: string;
  id: string;
  length: string;
  notes: string;
  piece: string;
  quarry: string;
  source_height_in: string;
  source_length_in: string;
  status: SlabDetailStatus;
  thickness: string;
  volume: string;
}

/** `get_slab_detail`'s body in the client vocabulary. */
export function mapSlabDetail(row: SlabDetailRow): SlabDetail {
  return {
    area: row.area,
    cost: row.cost,
    dimensionalWastage: row.dimensional_wastage,
    fullFaceVolume: row.full_face_volume,
    height: row.height,
    id: row.id,
    length: row.length,
    notes: row.notes,
    piece: row.piece,
    quarry: row.quarry,
    sourceHeightIn: row.source_height_in,
    sourceLengthIn: row.source_length_in,
    status: row.status,
    thickness: row.thickness,
    volume: row.volume,
  };
}
