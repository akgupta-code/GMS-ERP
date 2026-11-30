import type { SaleTableParams } from "@/types/sales";

/**
 * Sale rows are written by a dispatch, so the register has its own root: the invalidation map
 * names it for dispatch writes and customer writes, and nothing else refreshes it.
 */
export const salesKeys = {
  all: ["sales"] as const,
  detail: (userId: string, saleId: string) => [...salesKeys.details(userId), saleId] as const,
  /** Every open sale sheet. */
  details: (userId: string) => [...salesKeys.all, "detail", userId] as const,
  filterOptions: (userId: string) => [...salesKeys.all, "filter-options", userId] as const,
  list: (userId: string) => [...salesKeys.all, "list", userId] as const,
  table: (userId: string, params: SaleTableParams) =>
    [...salesKeys.list(userId), "table", params] as const,
};
