import { formatFactoryCodeList } from "@/lib/factory/factory-codes";
import { money } from "@/lib/factory/factory-operations";
import type { ProcessingTableRow } from "@/types/processing";
import type { ProcessingDetail, ProcessingDetailLine } from "@/types/processing-detail";
import { formatDisplayDateTime } from "@/utils/format-date";

/** One consumable line as the sheet prints it. */
export interface ProcessingConsumableView {
  /** The line's cost in ₹; absent for an employee, unknown until the detail read. */
  cost?: number;
  item: string;
  lineKey: string;
  processedArea: string;
  unit: string;
}

/**
 * The processing sheet as a render input. Every value the row cannot prove stays `undefined` and
 * paints a skeleton; the detail read fills it in.
 */
export interface ProcessingDetailView {
  /** `undefined` until the detail read; `[]` when the row already proves the entry has none. */
  consumables?: ProcessingConsumableView[];
  goodCount?: number;
  /** The processing line's name, the sheet's "Processing line" row. */
  machineName?: string;
  /** `money` text for the administrator's cost card. */
  processingCost?: string;
  scrappedCount?: number;
  selectedCount?: number;
  /** The collapsed selection list; detail-only. */
  slabUins?: string;
  /** `formatFactoryCodeList` text of the distinct source sawing jobs. */
  sourceJobs?: string;
  stage?: string;
  /** `formatDisplayDateTime` text. */
  startedAt?: string;
}

/** A row-less open: nothing is known until the detail read lands. */
export const PROCESSING_DETAIL_SKELETON: ProcessingDetailView = {};

function lineView(line: ProcessingDetailLine): ProcessingConsumableView {
  return {
    item: line.item,
    lineKey: line.lineKey,
    processedArea: line.processedArea,
    unit: line.unit,
    ...(line.cost === null ? {} : { cost: Number(line.cost) }),
  };
}

export function processingDetailView(detail: ProcessingDetail): ProcessingDetailView {
  return {
    consumables: detail.lines.map(lineView),
    goodCount: detail.goodCount,
    machineName: detail.machineName,
    ...(detail.processingCost === null
      ? {}
      : { processingCost: money(Number(detail.processingCost), 2) }),
    scrappedCount: detail.scrappedCount,
    selectedCount: detail.selectedCodes.length,
    slabUins: detail.slabUins,
    sourceJobs:
      detail.sourceJobs.length === 0 ? "—" : formatFactoryCodeList(detail.sourceJobs.join(", ")),
    stage: detail.stage,
    startedAt: formatDisplayDateTime(detail.startedAt),
  };
}

/**
 * The row's own first paint. Both reads take the stage, the start text (`to_char(…, 'YYYY-MM-DD"T"HH24:MI')`)
 * and the processing line's name from the same entry, and count the same selection: `query_processing_entries`
 * orders the entry's slabs by `pes.position` and its scrapped codes by `(scrap_number, position)`, exactly as
 * `get_processing_detail` does, so both counts agree. The cost is the identical
 * `app_private.processing_entry_cost(<entry>)::text` call the detail makes. The consumable lines are only
 * known when the row's summary is empty: `string_agg` over a line always prints that line's non-empty name and
 * positive area, so `''` proves the entry has no lines.
 */
export function processingPreview(row: ProcessingTableRow): ProcessingDetailView {
  return {
    ...(row.consumables === "" ? { consumables: [] } : {}),
    goodCount: row.goodCount,
    machineName: row.machineName,
    ...(row.processingCost === null
      ? {}
      : { processingCost: money(Number(row.processingCost), 2) }),
    scrappedCount: row.scrappedCount,
    selectedCount: row.selectedCodes.length,
    stage: row.stage,
    startedAt: formatDisplayDateTime(row.startedAt),
  };
}
