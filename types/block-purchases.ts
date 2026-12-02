import type { PageSize } from "@/lib/factory/data";

/**
 * One block of the paged block-purchase read. The server resolves the purchase grouping, the
 * derived status and the admin-only prices, so the page render never walks the factory lists.
 */
export interface BlockPurchaseTableRow {
  /** `billed_quantity` as exact decimal text; null on a lump-sum purchase. */
  billedQuantity: string | null;
  /** The block code the row actions address. */
  blockCode: string;
  /** The block's position inside its purchase, ascending in the default order. */
  blockPosition: number;
  /** The reader is an administrator and no block of the purchase is received or dressed. */
  canDelete: boolean;
  /** The purchase colour. */
  colourName: string;
  /** `purchase:PUR-n`, the group the row belongs to. */
  groupKey: string;
  /** Every block of the purchase before filters, for the group strip's "3 of 5 blocks shown". */
  groupTotalCount: number;
  /** The purchase's marking date, `YYYY-MM-DD`. */
  marked: string;
  /** Price per unit in ₹ as exact decimal text; null when the reader is not an admin. */
  price: string | null;
  /** `price × billed quantity` (or the price on a lump sum) as double text; admin only. */
  purchaseCost: string | null;
  /** The purchase's uuid, the id a delete addresses. */
  purchaseId: string;
  /** The purchase number the `PUR-n` reference and the group order use. */
  purchaseNumber: number;
  /** The source quarry. */
  quarryName: string;
  /**
   * The newest receipt line that measured the block, in exact decimal centimetres, as the phone
   * list's summary prints it; null while no receipt holds the block.
   */
  received: { height: string; length: string; width: string } | null;
  /** `Marked`, `Received`, `In lot`, `Sold` or `Scrapped`. */
  status: string;
  /** `CBM` or `Lump sum`. */
  unit: string;
  /** The purchase's stored version, which a delete must match. */
  version: number;
}

/** One page of the grouped block-purchase table: whole purchase groups plus its position. */
export interface BlockPurchaseTablePage {
  /** The page the server settled on, after clamping a request past the end. */
  page: number;
  /** The number of group pages the filters produce (at least one). */
  pageCount: number;
  /** Rows on every earlier page, so the footer's range starts at `pageStart + 1`. */
  pageStart: number;
  rows: BlockPurchaseTableRow[];
  /** Every block matching the filters, across all pages. */
  total: number;
}

export interface BlockPurchaseTableParams {
  dir: "asc" | "desc" | null;
  facets: {
    colour: string[];
    quarry: string[];
    /** The status tab, empty for `all`. */
    status: string[];
    unit: string[];
  };
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  sort: string | null;
  to: string | null;
}

export interface BlockPurchaseFilterOptions {
  colours: string[];
  quarries: string[];
  units: string[];
}

/** One block's receipt measurements: the stored dimensions plus the browser's double volume. */
export interface BlockPurchaseReceipt {
  /** Exact decimal text, centimetres; null until the block is received. */
  height: string | null;
  length: string | null;
  measured: boolean;
  received: boolean;
  /**
   * `volume − billed quantity` as double text, so the sheet prints the browser's own number; null
   * unless the block is measured on a CBM purchase with a billed quantity.
   */
  variance: string | null;
  /** `length × width × height ÷ 1 000 000` as double text; null unless measured. */
  volume: string | null;
  width: string | null;
}

/** One block purchase details sheet: every displayed figure the server computes. */
export interface BlockPurchaseDetail {
  batch: {
    /** The purchase's blocks in position order, the sheet's list order. */
    blockCodes: string[];
    /** Summed billed quantity in m³ as double text; null unless a CBM purchase. */
    totalBilled: string | null;
    /** Summed purchase cost in ₹ as double text; null when the reader is not an admin. */
    totalCost: string | null;
  };
  /** Exact decimal text; null on a lump-sum purchase. */
  billedQuantity: string | null;
  blockCode: string;
  colourName: string;
  hasBilledQuantity: boolean;
  /** The purchase's marking date, `YYYY-MM-DD`. */
  marked: string;
  notes: string;
  /** Price per unit in ₹ as exact decimal text; null when the reader is not an admin. */
  price: string | null;
  purchaseNumber: number;
  quarryName: string;
  receiving: BlockPurchaseReceipt;
  /** `Marked`, `Received`, `In lot`, `Sold` or `Scrapped`. */
  status: string;
  /** `CBM` or `Lump sum`. */
  unit: string;
}
