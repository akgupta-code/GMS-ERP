import type { FactoryRecord } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { slabIsReserved } from "@/lib/sales/booking-stock";

export function getUnallocatedPolishedSlabs(records: FactoryRecords): FactoryRecord[] {
  const allocated = new Set(records.lots.flatMap((lot) => lot.operation?.selectedIds ?? []));
  const sold = new Set(records.sales.flatMap((sale) => sale.operation?.selectedIds ?? []));
  const scrapped = new Set(
    records.scrap.flatMap((entry) => entry.items.map((item) => item.slabId))
  );
  return records.slabs.filter(
    (slab) =>
      slab.status === "Processing" &&
      slab.operation?.values.stage === "Polishing" &&
      !slab.operation.values.lot &&
      !allocated.has(slab.id) &&
      !sold.has(slab.id) &&
      !scrapped.has(slab.id) &&
      !slabIsReserved(records, slab.id)
  );
}
