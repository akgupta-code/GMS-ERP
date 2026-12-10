import "server-only";
import type {
  SawingCreateInput,
  SawingUpdateInput,
  SlabUpdateInput,
} from "@/lib/validations/sawing-input";
import type { SawingJob, SawingPage, SawingRange, SawingTableRow, Slab } from "@/types/sawing";

/** One row of `query_sawing_jobs`, as the RPC returns it. */
export interface SawingTableReadRow {
  can_delete: boolean;
  colour_name: string;
  dimensional_wastage: string;
  hours: string;
  ideal_count: number;
  input_volume: string;
  machine_name: string;
  output_area: string;
  piece_code: string;
  sawed_in: string;
  sawing_cost: string | null;
  sawing_id: string;
  sawing_number: number;
  sawing_wastage: string;
  slab_count: number;
  thickness: string;
  total_count: number;
  version: number;
}

interface SawingRangeRow {
  from: string;
  length: string;
  to: string;
  width: string;
}

interface SlabRow {
  base_cost: string | null;
  code: string;
  cost: string | null;
  height: string;
  height_override: boolean;
  length: string;
  length_override: boolean;
  lot_code: string | null;
  notes: string;
  /** Present on rows a form reads; the list read carries the job's quarry name only. */
  quarry_id?: string;
  sawing_cost: string | null;
  scrap_cost: string | null;
  serial: number;
  slab_id: string;
  stage: string;
  status: string;
  thickness: string;
  thickness_override: boolean;
  version: number;
}

export interface SawingReadRow {
  applied_area_rate: string | null;
  /** Present when the read supplies the job's frozen power rate; the list read does not yet. */
  applied_power_rate?: string | null;
  colour_name: string;
  created_at: string;
  cut_axis: string;
  dressing_number: number;
  has_more: boolean;
  kerf: string;
  machine_id: string;
  machine_name: string;
  notes: string;
  piece_code: string;
  quarry_name: string;
  ranges: SawingRangeRow[];
  sawed_in: string;
  sawed_out: string;
  sawing_id: string;
  sawing_number: number;
  slabs: SlabRow[];
  thickness: string;
  updated_at: string;
  version: number;
}

export function sawingCode(sawingNumber: number): string {
  return `SAW-${sawingNumber}`;
}

/** The paged read's rows in the table's vocabulary; `total_count` is read off the first row. */
export function mapSawingTableRows(rows: SawingTableReadRow[]): SawingTableRow[] {
  return rows.map((row) => ({
    canDelete: row.can_delete,
    colourName: row.colour_name,
    dimensionalWastage: row.dimensional_wastage,
    hours: row.hours,
    id: sawingCode(row.sawing_number),
    idealCount: row.ideal_count,
    inputVolume: row.input_volume,
    machineName: row.machine_name,
    outputArea: row.output_area,
    pieceCode: row.piece_code,
    sawedIn: row.sawed_in,
    sawingCost: row.sawing_cost,
    sawingId: row.sawing_id,
    sawingNumber: row.sawing_number,
    sawingWastage: row.sawing_wastage,
    slabCount: row.slab_count,
    thickness: row.thickness,
    version: row.version,
  }));
}

export function sawingToPayload(input: SawingCreateInput | SawingUpdateInput) {
  return {
    count: input.count ?? null,
    cut_axis: input.cutAxis ?? null,
    kerf: input.kerf,
    length: input.length ?? null,
    machine_id: input.machineId,
    notes: input.notes,
    piece_code: input.pieceCode,
    ranges:
      input.ranges?.map((item) => ({
        from: item.from,
        length: item.length,
        to: item.to,
        width: item.width,
      })) ?? null,
    sawed_in: input.sawedIn,
    sawed_out: input.sawedOut,
    thickness: input.thickness,
    width: input.width ?? null,
  };
}

export function slabToPayload(input: SlabUpdateInput) {
  return {
    length: input.length,
    notes: input.notes,
    thickness: input.thickness,
    width: input.width,
  };
}

function mapRange(row: SawingRangeRow): SawingRange {
  return { from: row.from, length: row.length, to: row.to, width: row.width };
}

function mapSlab(row: SlabRow): Slab {
  return {
    baseCost: row.base_cost,
    code: row.code,
    cost: row.cost,
    height: row.height,
    heightOverride: row.height_override,
    length: row.length,
    lengthOverride: row.length_override,
    lotCode: row.lot_code,
    notes: row.notes,
    sawingCost: row.sawing_cost,
    scrapCost: row.scrap_cost,
    ...(row.quarry_id === undefined ? {} : { quarryId: row.quarry_id }),
    serial: row.serial,
    slabId: row.slab_id,
    stage: row.stage,
    status: row.status,
    thickness: row.thickness,
    thicknessOverride: row.thickness_override,
    version: row.version,
  };
}

/**
 * The list RPC already returns one row per job with its ranges and slabs, so the mapper only
 * reshapes it into the factory record vocabulary.
 */
export function groupSawingJobs(rows: SawingReadRow[]): SawingPage {
  let hasMore = false;
  const jobs: SawingJob[] = rows.map((row) => {
    hasMore = hasMore || row.has_more;
    return {
      appliedAreaRate: row.applied_area_rate,
      ...(row.applied_power_rate === undefined || row.applied_power_rate === null
        ? {}
        : { appliedPowerRate: row.applied_power_rate }),
      colourName: row.colour_name,
      createdAt: row.created_at,
      cutAxis: row.cut_axis === "height" ? "height" : "width",
      dressingNumber: row.dressing_number,
      id: row.sawing_id,
      kerf: row.kerf,
      machineId: row.machine_id,
      machineName: row.machine_name,
      notes: row.notes,
      pieceCode: row.piece_code,
      quarryName: row.quarry_name,
      ranges: row.ranges.map(mapRange),
      sawedIn: row.sawed_in,
      sawedOut: row.sawed_out,
      sawingCode: sawingCode(row.sawing_number),
      sawingNumber: row.sawing_number,
      slabs: row.slabs.map(mapSlab),
      thickness: row.thickness,
      updatedAt: row.updated_at,
      version: row.version,
    };
  });
  const last = jobs.at(-1)?.sawingNumber ?? null;
  return { jobs, nextCursor: hasMore ? last : null };
}
