import type { ProcessingStage } from "@/constants/consumables";
import type { RecordSection } from "@/lib/factory/record-sections";
import type { BlockActivityPreset } from "@/types/production-reports";

export const BLOCK_ACTIVITY_PERIOD_OPTIONS = [
  { label: "This month", value: "this-month" },
  { label: "Last month", value: "last-month" },
  { label: "Last 3 months", value: "last-three-months" },
  { label: "Last 30 days", value: "last-30-days" },
  { label: "All time", value: "all-time" },
  { label: "Choose month", value: "month" },
  { label: "Custom range", value: "custom" },
] satisfies { label: string; value: BlockActivityPreset }[];

export const PRODUCTION_SECTIONS = ["blocks", "pieces", "sawing", "processing"] as const;
export const PRODUCTION_LOG_TITLES: Partial<Record<RecordSection, string>> = {
  blocks: "All block logs",
  pieces: "All dressing logs",
  processing: "All processing logs",
  sawing: "All sawing logs",
};
export const PROCESSING_STAGE_LABELS: Record<ProcessingStage, { pending: string; recent: string }> =
  {
    Curing: { pending: "Yet to be cured", recent: "Recently cured" },
    Grinding: { pending: "Yet to be ground", recent: "Recently ground" },
    Polishing: { pending: "Yet to be polished", recent: "Recently polished" },
  };
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
