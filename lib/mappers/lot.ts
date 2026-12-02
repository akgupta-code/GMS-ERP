import "server-only";
import type { FactoryRecord, RecordStatus } from "@/lib/factory/data";
import type { LotCreateInput, LotUpdateInput } from "@/lib/validations/lot-input";
import type { LotImage } from "@/types/lot-image";
import type {
  Lot,
  LotAdmission,
  LotPage,
  LotStatus,
  LotTableGroup,
  LotTableRow,
} from "@/types/lots";

interface LotAdmissionRow {
  area_sqft: string;
  slab_code: string;
  stocked_on: string;
}

export interface LotReadRow {
  admissions: LotAdmissionRow[];
  created_at: string;
  emptied_by_transfer: boolean;
  empty_material: string | null;
  empty_quarry: string | null;
  has_more: boolean;
  image_count: number;
  lot_id: string;
  lot_number: number;
  name: string;
  notes: string;
  quoted_price: string | null;
  slab_codes: string[];
  status: string;
  stocked_at: string;
  updated_at: string;
  version: number;
}

/**
 * One member slab of a lot in the move dialog's compact shape (`lot_transfer_context`): the fields
 * the source grid renders, without the cost subgraph the form never reads.
 */
export interface LotCompactSlabRow {
  code: string;
  height: string;
  height_override: boolean;
  length: string;
  length_override: boolean;
  lot_code: string;
  material: string;
  piece_code: string;
  serial: number;
  slab_id: string;
  stage: string;
  status: string;
  thickness: string;
  thickness_override: boolean;
}

export interface LotImageReadRow {
  byte_size: number | null;
  content_type: string | null;
  image_id: string;
  name: string;
  note: string;
  position: number;
  src: string | null;
  storage_path: string | null;
}

interface LotTableGroupRow {
  available: number;
  block_code: string;
  colour: string;
  dimensions: string;
  quarry: string;
  reserved: number;
  sold: number;
  total: number;
}

/** One row of `query_lots`, as the RPC returns it. */
export interface LotTableReadRow {
  available_slabs: number;
  average_cost: string | null;
  can_delete: boolean;
  cumulative_area: string;
  groups: LotTableGroupRow[];
  lot_id: string;
  lot_number: number;
  material: string;
  name: string;
  notes: string;
  production_cost: string | null;
  quoted_price: string | null;
  reserved_slabs: number;
  slab_codes: string[];
  status: string;
  stocked_at: string;
  total_count: number;
  total_slabs: number;
  version: number;
}

export function lotCode(lotNumber: number): string {
  return `LOT-${lotNumber}`;
}

/**
 * The move dialog's compact member rows in the factory record vocabulary, so `SlabSelection`
 * renders the same source grid from them: the dimensions, stage, status and lot code it reads,
 * and no cost subgraph.
 */
export function mapLotCompactSlabs(rows: LotCompactSlabRow[]): FactoryRecord[] {
  return rows.map((row) => ({
    date: "",
    id: row.code,
    material: row.material,
    operation: {
      id: row.code,
      lines: [],
      selectedIds: [],
      values: {
        dimensionUnit: "in",
        length: row.length,
        piece: row.piece_code,
        stage: row.stage,
        thickness: row.thickness,
        width: row.height,
      },
    },
    party: "Sawing output",
    quantity: "1",
    related: row.piece_code,
    status: row.status as RecordStatus,
  }));
}

/**
 * Only the stored fields travel; the database derives the reference, status, admissions,
 * image positions and every cost.
 */
export function lotToPayload(input: LotCreateInput | LotUpdateInput) {
  return {
    images: input.images.map((item) =>
      item.storagePath === undefined
        ? { id: item.id, name: item.name, note: item.note, src: item.src }
        : { id: item.id, name: item.name, note: item.note, storage_path: item.storagePath }
    ),
    name: input.name,
    notes: input.notes,
    quoted_price: input.quotedPrice ?? null,
    slab_codes: input.slabCodes,
    stocked_at: input.stockedAt,
  };
}

function mapAdmission(row: LotAdmissionRow): LotAdmission {
  return { areaSqft: row.area_sqft, slabCode: row.slab_code, stockedOn: row.stocked_on };
}

/**
 * The list RPC already returns one row per lot with its members and admissions, so the mapper
 * only reshapes it into the factory record vocabulary.
 */
export function groupLots(rows: LotReadRow[]): LotPage {
  let hasMore = false;
  const lots: Lot[] = rows.map((row) => {
    hasMore = hasMore || row.has_more;
    return {
      admissions: row.admissions.map(mapAdmission),
      createdAt: row.created_at,
      emptiedByTransfer: row.emptied_by_transfer,
      emptyMaterial: row.empty_material,
      emptyQuarry: row.empty_quarry,
      id: row.lot_id,
      imageCount: row.image_count,
      lotCode: lotCode(row.lot_number),
      lotNumber: row.lot_number,
      name: row.name,
      notes: row.notes,
      quotedPrice: row.quoted_price,
      slabCodes: row.slab_codes,
      status: row.status as LotStatus,
      stockedAt: row.stocked_at,
      updatedAt: row.updated_at,
      version: row.version,
    };
  });
  const last = lots.at(-1)?.lotNumber ?? null;
  return { lots, nextCursor: hasMore ? last : null };
}

function mapTableGroup(row: LotTableGroupRow): LotTableGroup {
  return {
    available: row.available,
    blockCode: row.block_code,
    colour: row.colour,
    dimensions: row.dimensions,
    quarry: row.quarry,
    reserved: row.reserved,
    sold: row.sold,
    total: row.total,
  };
}

/** The paged read's rows in the table's vocabulary; `total_count` is read off the first row. */
export function mapLotTableRows(rows: LotTableReadRow[]): LotTableRow[] {
  return rows.map((row) => ({
    availableSlabs: row.available_slabs,
    averageCost: row.average_cost,
    canDelete: row.can_delete,
    cumulativeArea: row.cumulative_area,
    groups: row.groups.map(mapTableGroup),
    id: lotCode(row.lot_number),
    lotId: row.lot_id,
    lotNumber: row.lot_number,
    material: row.material,
    name: row.name,
    notes: row.notes,
    productionCost: row.production_cost,
    quotedPrice: row.quoted_price,
    reservedSlabs: row.reserved_slabs,
    slabCodes: row.slab_codes,
    status: row.status as LotStatus,
    stockedAt: row.stocked_at,
    totalSlabs: row.total_slabs,
    version: row.version,
  }));
}

/**
 * A stored image is shown through its signed URL, and a legacy image through the data URL it still
 * holds. The read is ordered by `position`, so the stored order is kept.
 */
export function lotImagesFromRows(
  rows: LotImageReadRow[],
  signedUrls: ReadonlyMap<string, string>
): LotImage[] {
  return rows.map((row): LotImage => {
    if (row.storage_path === null) {
      return { id: row.image_id, name: row.name, note: row.note, src: row.src ?? "" };
    }
    return {
      id: row.image_id,
      name: row.name,
      note: row.note,
      src: signedUrls.get(row.storage_path) ?? "",
      storagePath: row.storage_path,
    };
  });
}
