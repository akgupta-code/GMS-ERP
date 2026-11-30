import "server-only";
import type { DressingReadRow } from "@/lib/mappers/dressing";
import { groupDressingEntries } from "@/lib/mappers/dressing";
import { type FactoryRecordMaps, mapFactoryRecords } from "@/lib/mappers/factory-records";
import type { LotReadRow } from "@/lib/mappers/lot";
import { groupLots } from "@/lib/mappers/lot";
import type { ProcessingReadRow } from "@/lib/mappers/processing";
import { groupProcessingEntries } from "@/lib/mappers/processing";
import type { PurchaseReadRow } from "@/lib/mappers/purchase";
import { groupPurchases } from "@/lib/mappers/purchase";
import type { ReceiptReadRow } from "@/lib/mappers/receipt";
import { groupReceipts } from "@/lib/mappers/receipt";
import type { SawingReadRow } from "@/lib/mappers/sawing";
import { groupSawingJobs } from "@/lib/mappers/sawing";

/**
 * The rows a lot form's context RPC returns, each in the shape its own list RPC returns, so the
 * layout's mappers produce the identical `FactoryRecord` rows. Every section a form leaves out
 * maps as an empty list.
 */
export interface LotFormContextRows {
  dressing?: DressingReadRow[];
  lots?: LotReadRow[];
  processing?: ProcessingReadRow[];
  purchases?: PurchaseReadRow[];
  receipts?: ReceiptReadRow[];
  sawing?: SawingReadRow[];
}

/** Runs the list mappers and `mapFactoryRecords` over a scoped subset of the factory records. */
export function mapLotFormContextRows(rows: LotFormContextRows): FactoryRecordMaps {
  const { purchases } = groupPurchases(rows.purchases ?? []);
  const { receipts } = groupReceipts(rows.receipts ?? []);
  const { entries: dressing } = groupDressingEntries(rows.dressing ?? []);
  const { jobs } = groupSawingJobs(rows.sawing ?? []);
  const { entries: processing } = groupProcessingEntries(rows.processing ?? []);
  const { lots } = groupLots(rows.lots ?? []);
  return mapFactoryRecords(purchases, receipts, dressing, jobs, processing, lots);
}
