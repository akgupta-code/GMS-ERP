import type { FactoryRecord } from "@/lib/factory/data";
import type { FactoryDraft } from "@/lib/factory/factory-operations";

export function successfulSlabIds(draft: FactoryDraft): string[] {
  return draft.selectedIds.filter((id) => !draft.scrappedIds?.includes(id));
}

export function processedSlabIds(draft: FactoryDraft): string[] {
  // Only legacy jobs excluded scrap from the current process and its charges.
  return draft.scrapAfterProcessing === false ? successfulSlabIds(draft) : draft.selectedIds;
}

export function canScrapSlab(slab: FactoryRecord): boolean {
  return Boolean(slab.operation) && slab.status !== "Sold" && slab.status !== "Scrapped";
}
