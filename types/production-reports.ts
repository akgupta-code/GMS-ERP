import type { ProcessingStage } from "@/constants/consumables";
import type { PRODUCTION_SECTIONS } from "@/constants/production-reports";

export type ProductionSection = (typeof PRODUCTION_SECTIONS)[number];

export type BlockActivityPreset =
  | "this-month"
  | "last-month"
  | "last-three-months"
  | "last-30-days"
  | "all-time"
  | "month"
  | "custom";

export interface ActivityDateRange {
  from: string;
  to: string;
}

export interface BlockActivityPeriod {
  preset: BlockActivityPreset;
  range: ActivityDateRange | null;
}

export interface ProcessingStart {
  selectedIds: string[];
  stage: ProcessingStage;
}
