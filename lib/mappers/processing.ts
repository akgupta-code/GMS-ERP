import "server-only";
import type { ProcessingStage } from "@/constants/consumables";
import type {
  ProcessingCreateInput,
  ProcessingUpdateInput,
} from "@/lib/validations/processing-input";
import type {
  ProcessingEntry,
  ProcessingLine,
  ProcessingPage,
  ProcessingScrap,
  ProcessingScrapItem,
  ProcessingTableRow,
} from "@/types/processing";

interface ProcessingLineRow {
  applied_rate: string | null;
  consumable_id: string;
  item: string;
  line_key: string;
  processed_area: string;
  unit: string;
}

interface ProcessingScrapItemRow {
  area: string;
  colour: string;
  lot_code: string | null;
  quarry: string;
  recipient_codes: string[];
  slab_code: string;
  stage: string;
}

interface ProcessingScrapRow {
  created_at: string;
  created_by_role: string;
  items: ProcessingScrapItemRow[];
  number: number;
  reason: string;
}

export interface ProcessingReadRow {
  cost: string | null;
  created_at: string;
  has_more: boolean;
  line_id: string;
  line_name: string;
  lines: ProcessingLineRow[];
  notes: string;
  processing_id: string;
  processing_number: number;
  scrap: ProcessingScrapRow | null;
  scrap_after_processing: boolean;
  scrap_reason: string;
  scrapped_codes: string[];
  slab_codes: string[];
  stage: string;
  started_at: string;
  updated_at: string;
  version: number;
}

/** One row of `query_processing_entries`: the displayed cells plus the grouping keys. */
export interface ProcessingTableReadRow {
  block_codes: string[];
  can_delete: boolean;
  colour_name: string;
  consumables: string;
  good_count: number;
  machine_name: string;
  processing_cost: string | null;
  processing_id: string;
  processing_number: number;
  scrapped_count: number;
  selected_codes: string[];
  stage: string;
  started_at: string;
  total_count: number;
  version: number;
}

export function processingCode(processingNumber: number): string {
  return `PRC-${processingNumber}`;
}

/** The paged table read: `PRC-n` ids and the client vocabulary, cells left as the RPC computed them. */
export function mapProcessingTableRows(rows: ProcessingTableReadRow[]): ProcessingTableRow[] {
  return rows.map((row) => ({
    blockCodes: row.block_codes,
    canDelete: row.can_delete,
    colourName: row.colour_name,
    consumables: row.consumables,
    goodCount: row.good_count,
    id: processingCode(row.processing_number),
    machineName: row.machine_name,
    processingCost: row.processing_cost,
    processingId: row.processing_id,
    processingNumber: row.processing_number,
    scrappedCount: row.scrapped_count,
    selectedCodes: row.selected_codes,
    stage: row.stage,
    startedAt: row.started_at,
    version: row.version,
  }));
}

export function processingToPayload(input: ProcessingCreateInput | ProcessingUpdateInput) {
  return {
    lines: input.lines.map((item) => ({
      consumable_id: item.consumableId,
      line_key: item.lineKey,
    })),
    notes: input.notes,
    processing_line_id: input.processingLineId,
    scrap_reason: input.scrapReason,
    scrapped_codes: input.scrappedCodes,
    slab_codes: input.slabCodes,
    stage: input.stage,
    started_at: input.startedAt,
  };
}

function mapLine(row: ProcessingLineRow): ProcessingLine {
  return {
    appliedRate: row.applied_rate,
    consumableId: row.consumable_id,
    item: row.item,
    lineKey: row.line_key,
    processedArea: row.processed_area,
    unit: row.unit,
  };
}

function mapScrapItem(row: ProcessingScrapItemRow): ProcessingScrapItem {
  return {
    area: row.area,
    colour: row.colour,
    lotCode: row.lot_code,
    quarry: row.quarry,
    recipientCodes: row.recipient_codes,
    slabCode: row.slab_code,
    stage: row.stage,
  };
}

function mapScrap(row: ProcessingScrapRow): ProcessingScrap {
  return {
    createdAt: row.created_at,
    createdByRole: row.created_by_role === "admin" ? "admin" : "employee",
    items: row.items.map(mapScrapItem),
    number: row.number,
  };
}

/**
 * The list RPC already returns one row per entry with its lines and scrap ledger, so the
 * mapper only reshapes it into the factory record vocabulary.
 */
export function groupProcessingEntries(rows: ProcessingReadRow[]): ProcessingPage {
  let hasMore = false;
  const entries: ProcessingEntry[] = rows.map((row) => {
    hasMore = hasMore || row.has_more;
    return {
      cost: row.cost,
      createdAt: row.created_at,
      id: row.processing_id,
      lines: row.lines.map(mapLine),
      notes: row.notes,
      processingCode: processingCode(row.processing_number),
      processingLineId: row.line_id,
      processingLineName: row.line_name,
      processingNumber: row.processing_number,
      scrap: row.scrap === null ? null : mapScrap(row.scrap),
      scrapAfterProcessing: row.scrap_after_processing,
      scrappedCodes: row.scrapped_codes,
      scrapReason: row.scrap_reason,
      slabCodes: row.slab_codes,
      stage: row.stage as ProcessingStage,
      startedAt: row.started_at,
      updatedAt: row.updated_at,
      version: row.version,
    };
  });
  const last = entries.at(-1)?.processingNumber ?? null;
  return { entries, nextCursor: hasMore ? last : null };
}
