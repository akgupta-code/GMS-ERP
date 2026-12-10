import type { FactoryRecord } from "@/lib/factory/data";
import {
  absorptionCost,
  type FactoryDraft,
  type FactoryRecords,
  getInventoryTotals,
  getSawingSlabCosts,
  getSelectedSlabs,
} from "@/lib/factory/factory-operations";
import { processedSlabIds } from "@/lib/factory/slab-scrap";
import type { MasterData } from "@/lib/masters/master-data";

export const productionCostStages = [
  { key: "purchase", label: "Block purchase" },
  { key: "transport", label: "Transport" },
  { key: "dressing", label: "Dressing" },
  { key: "sawing", label: "Sawing" },
  { key: "power", label: "Power" },
  { key: "grinding", label: "Grinding" },
  { key: "curing", label: "Curing" },
  { key: "polishing", label: "Polishing" },
  { key: "scrap", label: "Absorbed scrap cost" },
] as const;

type ProductionCosts = Record<(typeof productionCostStages)[number]["key"], number>;

function emptyProductionCosts(): ProductionCosts {
  return {
    curing: 0,
    dressing: 0,
    grinding: 0,
    polishing: 0,
    power: 0,
    purchase: 0,
    sawing: 0,
    scrap: 0,
    transport: 0,
  };
}

/**
 * A slab's cost breakdown in ₹: its sawing-job shares (purchase, transport, dressing, sawing, power)
 * plus each later process's absorption, split equally over that entry's processed slabs (the
 * agreed V1 rule), plus the scrap cost it absorbed. `null` when a source log is missing.
 */
function getSlabProductionCosts(
  slab: FactoryRecord,
  records: FactoryRecords,
  data: MasterData
): ProductionCosts | null {
  const sawing = records.sawing.find((job) => job.id === slab.related)?.operation;
  if (!sawing) {
    return null;
  }
  const costs = { ...emptyProductionCosts(), ...getSawingSlabCosts(sawing, records, data) };
  for (const record of records.processing) {
    const process = record.operation;
    if (!(process && processedSlabIds(process).includes(slab.id))) {
      continue;
    }
    // V1: distribute each entry equally among its selected slabs, not by area.
    const share = absorptionCost(process, data) / processedSlabIds(process).length;
    switch (process.values.stage) {
      case "Grinding":
        costs.grinding += share;
        break;
      case "Curing":
        costs.curing += share;
        break;
      case "Polishing":
        costs.polishing += share;
        break;
      default:
        return null;
    }
  }
  costs.scrap = Number(slab.operation?.values.scrapCost ?? 0);
  return costs;
}

/**
 * Lot production cost breakdown in ₹, summed over the lot's non-scrapped slabs, beside the lot
 * totals and the remaining (unsold) totals. Unrounded sums; `breakdown` is null unless it
 * reconciles with the stored slab costs to within a paisa.
 */
export function getInventoryProductionCosts(
  draft: FactoryDraft,
  records: FactoryRecords,
  data: MasterData
) {
  const totals = getInventoryTotals(draft, records);
  const slabs = getSelectedSlabs(draft, records).filter((slab) => slab.status !== "Scrapped");
  const remaining = getInventoryTotals(
    {
      ...draft,
      selectedIds: slabs.filter((slab) => slab.status !== "Sold").map((slab) => slab.id),
    },
    records
  );
  const costs = emptyProductionCosts();
  for (const slab of slabs) {
    const slabCosts = getSlabProductionCosts(slab, records, data);
    if (!slabCosts) {
      return { ...totals, breakdown: null, remaining };
    }
    for (const { key } of productionCostStages) {
      costs[key] += slabCosts[key];
    }
  }
  // Never present a partial or stale source-log breakdown as the full slab cost.
  const breakdownTotal = Object.values(costs).reduce((sum, cost) => sum + cost, 0);
  const reconciles = Math.abs(breakdownTotal - totals.cost) < 0.01;
  return { ...totals, breakdown: reconciles ? costs : null, remaining };
}
