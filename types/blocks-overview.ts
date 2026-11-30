import type { ActivityDateRange } from "@/types/production-reports";

/** The overview's activity range; null means all time. */
export type BlocksOverviewRange = ActivityDateRange | null;

/** One "By quarry" row: activity in range plus the all-dates receipt backlog. */
export interface BlocksOverviewQuarry {
  awaiting: number;
  /** Exact decimal text; null for an employee. */
  purchaseCost: string | null;
  purchased: number;
  quarry: string;
  received: number;
  /** Exact decimal text; null for an employee. */
  transportCost: string | null;
  trips: number;
}

export interface BlocksOverviewCarrier {
  /** Exact decimal text. */
  amount: string;
  name: string;
  trips: number;
}

/** One gantry row, counted over all dates. */
export interface BlocksOverviewStock {
  dressed: number;
  /** Exact decimal text, m³. */
  dressedVolume: string;
  quarry: string;
  undressed: number;
  /** Exact decimal text, m³. */
  undressedVolume: string;
  unmeasured: number;
}

export interface BlocksOverview {
  activity: {
    purchaseCost: string | null;
    purchased: number;
    quarries: BlocksOverviewQuarry[];
    received: number;
    transportCost: string | null;
    trips: number;
  };
  /** Null for an employee, who never receives the cost breakdown. */
  carriers: BlocksOverviewCarrier[] | null;
  /** Exact decimal text, m³, over all dates. */
  gantryAvailable: string;
  stock: BlocksOverviewStock[];
}
