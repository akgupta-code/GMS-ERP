/** The `get_stage_counts()` row: one pending count per stage the navigation can badge. */
export interface StageCounts {
  blocks: number;
  bookings: number;
  /** Pending day book entries; `null` for an employee, who has no day book count. */
  daybook_pending: number | null;
  lots: number;
  pieces: number;
  processing: number;
  receiving: number;
  sawing: number;
  scrap: number;
}

/**
 * The counts a workspace reads: every factory section, with sales and the slab register as
 * overviews at zero.
 */
export type StageSectionCounts = StageCounts & Record<"sales" | "slabs", number>;
