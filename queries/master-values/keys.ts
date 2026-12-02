import type { MasterRateIds } from "@/types/master-value";

/** The ids a rate read names, sorted and deduplicated so equal sets hash to one key. */
export function normalizeRateIds(ids: MasterRateIds): MasterRateIds {
  const sorted = (values: readonly string[]) => [...new Set(values)].sort();
  return {
    consumables: sorted(ids.consumables),
    dressing: sorted(ids.dressing),
    lines: sorted(ids.lines),
    sawing: sorted(ids.sawing),
  };
}

export function hasRateIds(ids: MasterRateIds): boolean {
  return (
    ids.consumables.length > 0 ||
    ids.dressing.length > 0 ||
    ids.lines.length > 0 ||
    ids.sawing.length > 0
  );
}

/**
 * The master values a draft reads on demand: one quarry's colours, one delivery pair and the
 * names and rates of the rows a draft picked. Each read sits under its own subtree so the
 * invalidation map can refresh exactly the forms a master write can change.
 */
export const masterValueKeys = {
  all: ["master-values"] as const,
  deliveryCharge: (userId: string, carrierId: string, quarryId: string) =>
    [...masterValueKeys.deliveryCharges(userId), carrierId, quarryId] as const,
  deliveryCharges: (userId: string) => [...masterValueKeys.all, "delivery", userId] as const,
  quarryColours: (userId: string, quarryId: string) =>
    [...masterValueKeys.quarryColoursRoot(userId), quarryId] as const,
  quarryColoursRoot: (userId: string) =>
    [...masterValueKeys.all, "quarry-colours", userId] as const,
  rates: (userId: string, ids: MasterRateIds) =>
    [...masterValueKeys.ratesRoot(userId), normalizeRateIds(ids)] as const,
  ratesRoot: (userId: string) => [...masterValueKeys.all, "rates", userId] as const,
};
