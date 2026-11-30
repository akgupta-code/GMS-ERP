/**
 * The `/lots` "To organise" cards and the administrator's unquoted lots are derived from slabs,
 * lots, reservations and dispatches. Their own root: the invalidation map names it for exactly
 * those writes, instead of every factory write reaching it through the sawing list.
 */
export const inventoryOverviewKeys = {
  all: ["inventory-overview"] as const,
  current: (userId: string) => [...inventoryOverviewKeys.all, "current", userId] as const,
};
