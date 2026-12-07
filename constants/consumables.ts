export const CONSUMABLE_TYPES = [
  "Resin",
  "Grinding abrasive",
  "Polishing abrasive",
  "Cutting abrasive",
] as const;
export type ConsumableType = (typeof CONSUMABLE_TYPES)[number];

export const PROCESSING_STAGES = ["Grinding", "Curing", "Polishing"] as const;
export type ProcessingStage = (typeof PROCESSING_STAGES)[number];

export const CONSUMABLE_TYPE_BY_STAGE: Record<ProcessingStage, ConsumableType> = {
  Curing: "Resin",
  Grinding: "Grinding abrasive",
  Polishing: "Polishing abrasive",
};

// All draft processing stages are costed by the selected slab area, including curing.
export const CONSUMABLE_WORK_UNIT = "sq. ft.";
export const CONSUMABLE_WORK_UNITS = [CONSUMABLE_WORK_UNIT] as const;
