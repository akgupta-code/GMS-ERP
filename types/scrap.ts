import type { PageSize } from "@/lib/factory/data";

/** One frozen donor of a scrap ledger entry, as `list_scrap` returns it. */
export interface ScrapEntryItem {
  /** Frozen slab area in sq. ft. as exact decimal text. */
  area: string;
  colour: string;
  /** Lot code frozen at scrapping; null when the slab was not on a lot. */
  lotCode: string | null;
  quarry: string;
  /**
   * Slab codes of the frozen cost recipients, in slab-serial order: the surviving siblings of
   * the donor's sawing job that absorbed its cost. Empty for a donor with no siblings.
   */
  recipientCodes: string[];
  slabCode: string;
  /** The stage the donor had reached when it was scrapped. */
  stage: string;
}

export interface ScrapEntry {
  /** Whether the caller may delete this entry: an administrator, and it is the newest entry. */
  canDelete: boolean;
  createdAt: string;
  createdByRole: "admin" | "employee";
  items: ScrapEntryItem[];
  /** Raw `slab_scrap_entries.scrap_number`; callers format it as `SCR-n`. */
  number: number;
  /** Source processing reference, `PRC-n`; null for an independent entry. */
  processingCode: string | null;
  reason: string;
  scrapId: string;
}

export interface ScrapPage {
  entries: ScrapEntry[];
  nextCursor: number | null;
}

export interface ScrapRecorded {
  scrapCode: string;
  scrapId: string;
  scrapNumber: number;
}

export type ScrapHistorySort = "recorded" | "area";
export type ScrapStockSort = "quarry" | "colour" | "count" | "area";
export type ScrapSortDirection = "asc" | "desc";

/** One page of the history read: the entries and the count after every filter. */
export interface ScrapHistoryPage {
  entries: ScrapEntry[];
  total: number;
}

/** Administrators only: the cost a donor slab carried into its scrap with no recipient left to take it. */
export interface ScrapCostNotRecovered {
  /** Rupees, the donor's accumulated cost at scrapping. */
  amount: number;
  scrapId: string;
  slabCode: string;
}

export interface ScrapCostNotRecoveredParams {
  processingNumbers: number[];
  scrapIds: string[];
  slabCodes: string[];
}

export interface ScrapHistoryParams {
  dir: ScrapSortDirection | null;
  facets: {
    colour: string[];
    quarry: string[];
    recordedBy: string[];
    stage: string[];
  };
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  sort: ScrapHistorySort | null;
  to: string | null;
}

export interface ScrapStockParams {
  dir: ScrapSortDirection | null;
  facets: {
    colour: string[];
    quarry: string[];
  };
  sort: ScrapStockSort | null;
}

export interface ScrapStockGroup {
  /** Summed frozen item area, exact decimal text. */
  area: string;
  colour: string;
  count: number;
  quarry: string;
}

/** The grouped stock rows plus the footer totals over the same filtered set. */
export interface ScrapStockPage {
  groups: ScrapStockGroup[];
  totals: {
    area: string;
    count: number;
  };
}

/** The one options read both scrap tables share. */
export interface ScrapFilterOptions {
  colours: string[];
  quarries: string[];
  recordedBy: string[];
  stages: string[];
}
