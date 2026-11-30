/** One "To organise" block: polished slabs outside every lot, grouped by their root block. */
export interface InventoryOverviewBlock {
  /** Exact decimal text, sq. ft. */
  area: string;
  blockCode: string;
  slabCount: number;
}

/** One administrator-only "To view" card: a lot with no quoted price. */
export interface InventoryOverviewUnquotedLot {
  /** Exact decimal text, sq. ft. */
  area: string;
  /** Server reference, `LOT-n`. */
  lotCode: string;
  name: string;
  slabCount: number;
}

export interface InventoryOverview {
  pending: InventoryOverviewBlock[];
  unquotedLots: InventoryOverviewUnquotedLot[];
}
