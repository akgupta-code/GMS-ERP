import { SLAB_DIMENSION_DECIMAL_PLACES } from "@/constants/measurements";
import {
  type FactoryDraft,
  type FactoryRecords,
  getSelectedSlabs,
} from "@/lib/factory/factory-operations";
import { slabDimensionInches, slabDimensionText } from "@/lib/factory/slab-dimensions";
import { slabIsReserved } from "@/lib/sales/booking-stock";

interface InventoryDimensionGroup {
  available: number;
  count: number;
  dimensions: string;
  height: number | null;
  key: string;
  length: number | null;
}

function measuredDimension(values: Record<string, string>, key: "length" | "width") {
  const inches = slabDimensionInches(values, key);
  return values[key]?.trim() && inches > 0
    ? Number(inches.toFixed(SLAB_DIMENSION_DECIMAL_PLACES))
    : null;
}

export function getInventoryDimensionBreakdown(draft: FactoryDraft, records: FactoryRecords) {
  const groups = new Map<string, InventoryDimensionGroup>();
  let count = 0;
  let available = 0;

  for (const slab of getSelectedSlabs(draft, records)) {
    if (slab.status === "Scrapped") {
      continue;
    }
    const values = slab.operation?.values ?? {};
    const length = measuredDimension(values, "length");
    const height = measuredDimension(values, "width");
    const measured = length !== null && height !== null;
    // Group at the same inch precision used throughout the slab UI.
    const key = measured ? `${length}:${height}` : "unmeasured";
    const group = groups.get(key) ?? {
      available: 0,
      count: 0,
      dimensions: measured
        ? slabDimensionText({ dimensionUnit: "in", length: String(length), width: String(height) })
        : "Not measured",
      height: measured ? height : null,
      key,
      length: measured ? length : null,
    };
    group.count += 1;
    count += 1;
    if (slab.status !== "Sold" && !slabIsReserved(records, slab.id)) {
      group.available += 1;
      available += 1;
    }
    groups.set(key, group);
  }

  return {
    available,
    count,
    groups: [...groups.values()].sort(
      (left, right) =>
        (right.length ?? -1) - (left.length ?? -1) || (right.height ?? -1) - (left.height ?? -1)
    ),
  };
}
