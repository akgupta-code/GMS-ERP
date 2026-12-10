import type { RatedMasterKind } from "@/types/master-rate";

/** The first rate's date. Each master's first row is dated here and applies from the start. */
export const FIRST_RATE_DATE = "2000-01-01";

/** The message for an empty amount, worded for the master's unit. Labels: see `lib/masters/master-data.ts`. */
export const MASTER_RATE_EMPTY_MESSAGES: Record<RatedMasterKind, string> = {
  consumable: "Enter a cost per sq. ft.",
  dressing: "Enter a cost per cut.",
  power: "Enter a cost per sq. ft.",
  sawing: "Enter a cost per sq. ft.",
  transport: "Enter a delivery charge.",
};

export const RATE_DATE_EMPTY_MESSAGE = "Choose an effective date.";
