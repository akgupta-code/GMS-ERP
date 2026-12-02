import "server-only";
import type { ScrapRecordInput } from "@/lib/validations/scrap-input";
import type { ScrapEntry, ScrapEntryItem } from "@/types/scrap";

interface ScrapItemRow {
  area: string;
  colour: string;
  lot_code: string | null;
  quarry: string;
  recipient_codes: string[];
  slab_code: string;
  stage: string;
}

export interface ScrapReadRow {
  can_delete: boolean;
  created_at: string;
  created_by_role: string;
  has_more: boolean;
  items: ScrapItemRow[];
  processing_code: string | null;
  reason: string;
  scrap_id: string;
  scrap_number: number;
}

/** The paged history read returns the same entry rows without the cursor's `has_more`. */
export type ScrapEntryRow = Omit<ScrapReadRow, "has_more">;

export function scrapCode(scrapNumber: number): string {
  return `SCR-${scrapNumber}`;
}

export function scrapToPayload(input: ScrapRecordInput) {
  return { reason: input.reason, slab_codes: input.slabCodes };
}

function mapItem(row: ScrapItemRow): ScrapEntryItem {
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

function mapEntry(row: ScrapEntryRow): ScrapEntry {
  return {
    canDelete: row.can_delete,
    createdAt: row.created_at,
    createdByRole: row.created_by_role === "admin" ? "admin" : "employee",
    items: row.items.map(mapItem),
    number: row.scrap_number,
    processingCode: row.processing_code,
    reason: row.reason,
    scrapId: row.scrap_id,
  };
}

/** The paged history read: the same entry shape, without the cursor's `has_more`. */
export function mapScrapEntries(rows: ScrapEntryRow[]): ScrapEntry[] {
  return rows.map(mapEntry);
}
