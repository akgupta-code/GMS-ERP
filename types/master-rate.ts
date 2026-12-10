/** The money masters whose rates are dated: the four with an owner row, and the factory-wide power. */
export const MASTER_RATE_KINDS = [
  "dressing",
  "sawing",
  "consumable",
  "transport",
  "power",
] as const;
/** The rated masters' kinds. Named apart from `MasterRateKind` in `types/master-value.ts`, which lists the masters a draft names. */
export type RatedMasterKind = (typeof MASTER_RATE_KINDS)[number];

/** The rate fields a validation message can name. */
export type MasterRateField =
  | "effectiveOn"
  | "fixedAmount"
  | "productionEstimate"
  | "rate"
  | "variableRate";

/** A refused rate change. `field` names the input the message is about; null for a refusal of the whole change. */
export interface MasterRateError {
  field: MasterRateField | null;
  message: string;
}

export const MASTER_RATE_ACTIONS = ["add", "edit", "remove"] as const;
export type MasterRateAction = (typeof MASTER_RATE_ACTIONS)[number];

/** `current` is the row in force today, `scheduled` starts after today, `past` ended before it. */
export type MasterRatePeriodStatus = "current" | "scheduled" | "past";

/** A dated rate row. Money is exact decimal text. */
export interface MasterRatePeriod {
  /** The first day the rate applies, as `YYYY-MM-DD`. */
  effectiveOn: string;
  /** The last day before the next later row; `null` for the newest row, which is open-ended. */
  effectiveTo: string | null;
  /** A power period's monthly bill in ₹; null for the other kinds. */
  fixedAmount: string | null;
  id: string;
  /** The first row of the master, dated 2000-01-01. Its date cannot change and it cannot be removed. */
  isFloor: boolean;
  /** A power period's production estimate in sq. ft. per month; null for the other kinds. */
  productionEstimate: string | null;
  rate: string;
  recordedAt: string;
  recordedByName: string | null;
  status: MasterRatePeriodStatus;
  /** A power period's variable rate in ₹ per sq. ft.; null for the other kinds. */
  variableRate: string | null;
  version: number;
}

/** Entries whose saved rate a change moved, per kind. */
export interface MasterRateEntryCounts {
  dressing: number;
  /** Sawing jobs a power change repriced. */
  power: number;
  processing: number;
  receipts: number;
  sawing: number;
}

/** One recorded change (a ledger row). Dates are `YYYY-MM-DD`; money is exact decimal text. */
export interface MasterRateChange {
  action: MasterRateAction;
  effectiveAfter: string | null;
  effectiveBefore: string | null;
  entries: MasterRateEntryCounts;
  entriesInWindow: number;
  /** A power change's inputs before and after; null for the other kinds. */
  fixedAmountAfter: string | null;
  fixedAmountBefore: string | null;
  id: string;
  productionEstimateAfter: string | null;
  productionEstimateBefore: string | null;
  rateAfter: string | null;
  rateBefore: string | null;
  recordedAt: string;
  recordedByName: string | null;
  soldSlabsAdjusted: number;
  totalDifference: string;
  variableRateAfter: string | null;
  variableRateBefore: string | null;
  windowFrom: string;
  windowTo: string | null;
}

/**
 * One page of a master's dated rows, newest first. The latest page holds every scheduled period, the
 * current one, and the most recent past ones, up to ten. `cursor` is the oldest past date on the page:
 * pass it as `before` to read the next older page while `hasOlder` is true. `changes` is present only
 * on the latest page, and only when the read asked for it (`?include=changes`).
 */
export interface MasterRateHistory {
  changes?: MasterRateChange[];
  cursor: string | null;
  hasOlder: boolean;
  periods: MasterRatePeriod[];
  /** Every period of the master, including the floor and the ones not on this page. */
  total: number;
}

/** The period that starts on a day, from `?startsOn=`; null when none does. The floor is never returned. */
export interface MasterRatePeriodLookup {
  period: MasterRatePeriod | null;
}

/** The values a proposed change is computed from. The apply compares them with the guard. */
export interface MasterRateGuardInput {
  action: MasterRateAction;
  effectiveOn: string | null;
  expectedVersion: number | null;
  /** A power change's monthly bill in ₹; null for the other kinds and for a removal. */
  fixedAmount: number | null;
  kind: RatedMasterKind;
  ownerId: string;
  periodId: string | null;
  /** A power change's production estimate in sq. ft. per month; null for the other kinds. */
  productionEstimate: number | null;
  /** The rate as a JSON number, as the database returns it. */
  rate: number | null;
  /** A power change's variable rate in ₹ per sq. ft.; null for the other kinds. */
  variableRate: number | null;
}

/** What a preview computed. Apply takes this back unchanged as its guard. */
export interface MasterRateSummary {
  /** Set when the change is written to the ledger; `null` otherwise. */
  changeId: string | null;
  entries: MasterRateEntryCounts;
  /** The window's first day. */
  from: string;
  input: MasterRateGuardInput;
  /** Every entry the window re-resolved. The 2,000-entry cap is measured on it. */
  inWindow: number;
  recorded: boolean;
  soldSlabs: number;
  /** The window's last day; `null` when no later rate exists. */
  to: string | null;
  totalDifference: string;
}

/** What the admin entered for one change, for preview and apply. */
export interface MasterRateChangeInput {
  action: MasterRateAction;
  effectiveOn: string | null;
  expectedVersion: number | null;
  periodId: string | null;
  rate: string | null;
}

export interface MasterRateApplyInput extends MasterRateChangeInput {
  guard: MasterRateSummary;
}

/** What the admin entered for one power change. The rate is derived by the database, not typed. */
export interface PowerCostChangeInput {
  action: MasterRateAction;
  effectiveOn: string | null;
  expectedVersion: number | null;
  /** Monthly fixed amount (₹) as typed; null for a removal. */
  fixedAmount: string | null;
  periodId: string | null;
  /** Production estimate (sq. ft. / month) as typed; null for a removal. */
  productionEstimate: string | null;
  /** Variable cost / sq. ft. (₹) as typed; null for a removal. */
  variableRate: string | null;
}

export interface PowerCostApplyInput extends PowerCostChangeInput {
  guard: MasterRateSummary;
}

/** A dated row of the entry-form schedules: the rate in force on each date is the latest not after it. */
export interface MasterRateSchedulePeriod {
  effectiveOn: string;
  /** A power row's inputs; null for the other kinds. */
  fixedAmount: string | null;
  kind: RatedMasterKind;
  ownerId: string;
  productionEstimate: string | null;
  rate: string;
  variableRate: string | null;
}

/** The masters a draft names. Administrators only receive rows. */
export interface MasterRateScheduleQuery {
  carrierId: string | null;
  consumableIds: string[];
  dressingIds: string[];
  /** True when the draft's preview also needs the factory-wide power schedule. */
  power: boolean;
  quarryId: string | null;
  sawingIds: string[];
}

/** A dispatched slab's sale cost. Money is exact decimal text. */
export interface SaleCostNote {
  costAtSale: string;
  costNow: string;
  difference: string;
  dispatchItemId: string;
  slabId: string;
}
