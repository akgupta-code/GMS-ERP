/** One "Dressing stock by quarry" row. */
export interface DressingOverviewStockRow {
  /** Available dressed pieces: current revisions with no sawing job. */
  dressed: number;
  /** Exact decimal text, m³. */
  dressedVolume: string;
  quarry: string;
  /** Received blocks still waiting for their first dressing. */
  undressed: number;
}

export interface DressingOverview {
  /** Awaiting dressing blocks summed over the stock rows. */
  awaitingDressing: number;
  /** Available dressed pieces summed over the stock rows. */
  dressedAvailable: number;
  stock: DressingOverviewStockRow[];
  /** Exact decimal text, a percentage; null while no entry has a measured input. */
  wastagePercent: string | null;
  /** Exact decimal text, m³. */
  wastageTotal: string;
}
