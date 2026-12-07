import type {
  ScrapCostNotRecoveredParams,
  ScrapHistoryParams,
  ScrapStockParams,
} from "@/types/scrap";

/**
 * Each read has its own subtree so the invalidation map (`queries/invalidation.ts`) can refresh
 * exactly the open reads a write can change. The scrap dialog's two candidate reads are their own
 * subtree: sawing, processing, lot, dispatch and scrap writes refresh them, and no other read
 * answers under their key.
 */
export const scrapKeys = {
  all: ["scrap"] as const,
  /** The scrap dialog's piece options and one piece's slabs. */
  candidates: (userId: string) => [...scrapKeys.all, "candidates", userId] as const,
  /** `scrap_cost_not_recovered`: the administrator's lost cost for the rows open on screen. */
  costNotRecovered: (userId: string) => [...scrapKeys.all, "cost-not-recovered", userId] as const,
  costNotRecoveredPage: (userId: string, params: ScrapCostNotRecoveredParams) =>
    [...scrapKeys.costNotRecovered(userId), params] as const,
  filterOptions: (userId: string) => [...scrapKeys.all, "filter-options", userId] as const,
  history: (userId: string) => [...scrapKeys.all, "history", userId] as const,
  historyPage: (userId: string, params: ScrapHistoryParams) =>
    [...scrapKeys.history(userId), params] as const,
  pieceSlabs: (userId: string, piece: string) =>
    [...scrapKeys.candidates(userId), "piece-slabs", piece] as const,
  pieces: (userId: string) => [...scrapKeys.candidates(userId), "pieces"] as const,
  stock: (userId: string) => [...scrapKeys.all, "stock", userId] as const,
  stockPage: (userId: string, params: ScrapStockParams) =>
    [...scrapKeys.stock(userId), params] as const,
};
