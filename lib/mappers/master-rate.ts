import { z } from "zod";
import {
  MASTER_RATE_ACTIONS,
  MASTER_RATE_KINDS,
  type MasterRateChange,
  type MasterRatePeriod,
  type MasterRateSchedulePeriod,
  type MasterRateSummary,
  type SaleCostNote,
} from "@/types/master-rate";

/* The rows the rate functions return, as PostgREST sends them (snake_case, exact text). */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const count = z.number().int().nonnegative();
const action = z.enum(MASTER_RATE_ACTIONS);
const kind = z.enum(MASTER_RATE_KINDS);

export const periodRowSchema = z.object({
  effective_on: isoDate,
  fixed_amount: z.string().nullable(),
  is_floor: z.boolean(),
  period_id: z.uuid(),
  production_estimate: z.string().nullable(),
  rate: z.string(),
  recorded_at: z.string(),
  recorded_by_name: z.string().nullable(),
  status: z.enum(["current", "scheduled", "past"]),
  variable_rate: z.string().nullable(),
  version: z.number().int().positive(),
});

export const changeRowSchema = z.object({
  action,
  change_id: z.uuid(),
  effective_after: isoDate.nullable(),
  effective_before: isoDate.nullable(),
  entries_dressing: count,
  entries_in_window: count,
  entries_power: count,
  entries_processing: count,
  entries_receipts: count,
  entries_sawing: count,
  fixed_amount_after: z.string().nullable(),
  fixed_amount_before: z.string().nullable(),
  production_estimate_after: z.string().nullable(),
  production_estimate_before: z.string().nullable(),
  rate_after: z.string().nullable(),
  rate_before: z.string().nullable(),
  recorded_at: z.string(),
  recorded_by_name: z.string().nullable(),
  sold_slabs_adjusted: count,
  total_difference: z.string(),
  variable_rate_after: z.string().nullable(),
  variable_rate_before: z.string().nullable(),
  window_from: isoDate,
  window_to: isoDate.nullable(),
});

export const summaryRowSchema = z.object({
  change_id: z.uuid().nullable(),
  entries: z.object({
    dressing: count,
    power: count,
    processing: count,
    receipts: count,
    sawing: count,
  }),
  from: isoDate,
  in_window: count,
  input: z.object({
    action,
    effective_on: isoDate.nullable(),
    expected_version: z.number().int().positive().nullable(),
    fixed_amount: z.number().nonnegative().nullable().optional(),
    kind,
    owner_id: z.uuid(),
    period_id: z.uuid().nullable(),
    production_estimate: z.number().positive().nullable().optional(),
    rate: z.number().nonnegative().nullable(),
    variable_rate: z.number().nonnegative().nullable().optional(),
  }),
  recorded: z.boolean(),
  sold_slabs: count,
  to: isoDate.nullable(),
  total_difference: z.string(),
});

export const scheduleRowSchema = z.object({
  effective_on: isoDate,
  fixed_amount: z.string().nullable(),
  kind,
  owner_id: z.uuid(),
  production_estimate: z.string().nullable(),
  rate: z.string(),
  variable_rate: z.string().nullable(),
});

export const saleCostRowSchema = z.object({
  cost_at_sale: z.string(),
  cost_now: z.string(),
  difference: z.string(),
  dispatch_item_id: z.uuid(),
  slab_id: z.uuid(),
});

type PeriodRow = z.infer<typeof periodRowSchema>;
type ChangeRow = z.infer<typeof changeRowSchema>;
type SummaryRow = z.infer<typeof summaryRowSchema>;

/** The day before an ISO date, as an ISO date. */
function dayBefore(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/**
 * Rows arrive newest first. A row ends the day before the next later row starts; the newest row
 * has no end.
 */
export function mapMasterRatePeriods(rows: readonly PeriodRow[]): MasterRatePeriod[] {
  return rows.map((row, index) => {
    const later = index > 0 ? rows[index - 1] : undefined;
    return {
      effectiveOn: row.effective_on,
      effectiveTo: later ? dayBefore(later.effective_on) : null,
      fixedAmount: row.fixed_amount,
      id: row.period_id,
      isFloor: row.is_floor,
      productionEstimate: row.production_estimate,
      rate: row.rate,
      recordedAt: row.recorded_at,
      recordedByName: row.recorded_by_name,
      status: row.status,
      variableRate: row.variable_rate,
      version: row.version,
    };
  });
}

export function mapMasterRateChanges(rows: readonly ChangeRow[]): MasterRateChange[] {
  return rows.map((row) => ({
    action: row.action,
    effectiveAfter: row.effective_after,
    effectiveBefore: row.effective_before,
    entries: {
      dressing: row.entries_dressing,
      power: row.entries_power,
      processing: row.entries_processing,
      receipts: row.entries_receipts,
      sawing: row.entries_sawing,
    },
    entriesInWindow: row.entries_in_window,
    fixedAmountAfter: row.fixed_amount_after,
    fixedAmountBefore: row.fixed_amount_before,
    id: row.change_id,
    productionEstimateAfter: row.production_estimate_after,
    productionEstimateBefore: row.production_estimate_before,
    rateAfter: row.rate_after,
    rateBefore: row.rate_before,
    recordedAt: row.recorded_at,
    recordedByName: row.recorded_by_name,
    soldSlabsAdjusted: row.sold_slabs_adjusted,
    totalDifference: row.total_difference,
    variableRateAfter: row.variable_rate_after,
    variableRateBefore: row.variable_rate_before,
    windowFrom: row.window_from,
    windowTo: row.window_to,
  }));
}

export function mapMasterRateSummary(row: SummaryRow): MasterRateSummary {
  return {
    changeId: row.change_id,
    entries: {
      dressing: row.entries.dressing,
      power: row.entries.power,
      processing: row.entries.processing,
      receipts: row.entries.receipts,
      sawing: row.entries.sawing,
    },
    from: row.from,
    input: {
      action: row.input.action,
      effectiveOn: row.input.effective_on,
      expectedVersion: row.input.expected_version,
      fixedAmount: row.input.fixed_amount ?? null,
      kind: row.input.kind,
      ownerId: row.input.owner_id,
      periodId: row.input.period_id,
      productionEstimate: row.input.production_estimate ?? null,
      rate: row.input.rate,
      variableRate: row.input.variable_rate ?? null,
    },
    inWindow: row.in_window,
    recorded: row.recorded,
    soldSlabs: row.sold_slabs,
    to: row.to,
    totalDifference: row.total_difference,
  };
}

/**
 * The guard the apply compares with its own computation, in the key names the database reads. The
 * values are the preview's, unchanged. A power change pins its three inputs here too; the other
 * kinds omit them, because the engine's own input for them has no such keys.
 */
export function toMasterRateGuard(guard: MasterRateSummary): Record<string, unknown> {
  const power =
    guard.input.kind === "power"
      ? {
          fixed_amount: guard.input.fixedAmount,
          production_estimate: guard.input.productionEstimate,
          variable_rate: guard.input.variableRate,
        }
      : {};
  return {
    change_id: guard.changeId,
    entries: {
      dressing: guard.entries.dressing,
      power: guard.entries.power,
      processing: guard.entries.processing,
      receipts: guard.entries.receipts,
      sawing: guard.entries.sawing,
    },
    from: guard.from,
    in_window: guard.inWindow,
    input: {
      action: guard.input.action,
      effective_on: guard.input.effectiveOn,
      expected_version: guard.input.expectedVersion,
      ...power,
      kind: guard.input.kind,
      owner_id: guard.input.ownerId,
      period_id: guard.input.periodId,
      rate: guard.input.rate,
    },
    recorded: guard.recorded,
    sold_slabs: guard.soldSlabs,
    to: guard.to,
    total_difference: guard.totalDifference,
  };
}

export function mapMasterRateSchedules(
  rows: readonly z.infer<typeof scheduleRowSchema>[]
): MasterRateSchedulePeriod[] {
  return rows.map((row) => ({
    effectiveOn: row.effective_on,
    fixedAmount: row.fixed_amount,
    kind: row.kind,
    ownerId: row.owner_id,
    productionEstimate: row.production_estimate,
    rate: row.rate,
    variableRate: row.variable_rate,
  }));
}

export function mapSaleCostNotes(
  rows: readonly z.infer<typeof saleCostRowSchema>[]
): SaleCostNote[] {
  return rows.map((row) => ({
    costAtSale: row.cost_at_sale,
    costNow: row.cost_now,
    difference: row.difference,
    dispatchItemId: row.dispatch_item_id,
    slabId: row.slab_id,
  }));
}
