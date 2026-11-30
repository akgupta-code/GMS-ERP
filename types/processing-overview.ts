import type { ProcessingStage } from "@/constants/consumables";

/** "Recent processing" shows the latest three blocks, or the caller's local day. */
export type ProcessingOverviewPeriod = "latest" | "today";

/** One block row; only recent blocks carry consumables. */
export interface ProcessingOverviewBlock {
  /** Exact decimal text, sq. ft. */
  area: string;
  blockCode: string;
  consumables: string[];
  slabCount: number;
}

/** A block waiting for its next stage: its slabs in the browser's `newestProductionFirst` order. */
export interface ProcessingOverviewPendingBlock extends ProcessingOverviewBlock {
  /** The waiting slabs' codes, in the order the form selects them; they start processing. */
  slabCodes: string[];
}

export interface ProcessingOverviewStage {
  pending: ProcessingOverviewPendingBlock[];
  recent: ProcessingOverviewBlock[];
  stage: ProcessingStage;
}

export interface ProcessingOverview {
  stages: ProcessingOverviewStage[];
}
