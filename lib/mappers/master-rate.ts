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
  is_floor: z.boolean(),
  period_id: z.uuid(),
  rate: z.string(),
  recorded_at: z.string(),
  recorded_by_name: z.string().nullable(),
  status: z.enum(["current", "scheduled", "past"]),
  version: z.number().int().positive(),
});

export const changeRowSchema = z.object({
  action,
  change_id: z.uuid(),
  effective_after: isoDate.nullable(),
  effective_before: isoDate.nullable(),
  entries_dressing: count,
  entries_in_window: count,
  entries_processing: count,
  entries_receipts: count,
  entries_sawing: count,
  rate_after: z.string().nullable(),
  rate_before: z.string().nullable(),
  recorded_at: z.string(),
  recorded_by_name: z.string().nullable(),
  sold_slabs_adjusted: count,
  total_difference: z.string(),
  window_from: isoDate,
  window_to: isoDate.nullable(),
});

export const summaryRowSchema = z.object({
  change_id: z.uuid().nullable(),
  entries: z.object({
    dressing: count,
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
    kind,
    owner_id: z.uuid(),
    period_id: z.uuid().nullable(),
    rate: z.number().nonnegative().nullable(),
  }),
  recorded: z.boolean(),
  sold_slabs: count,
  to: isoDate.nullable(),
  total_difference: z.string(),
});

export const scheduleRowSchema = z.object({
  effective_on: isoDate,
  kind,
  owner_id: z.uuid(),
  rate: z.string(),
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
      id: row.period_id,
      isFloor: row.is_floor,
      rate: row.rate,
      recordedAt: row.recorded_at,
      recordedByName: row.recorded_by_name,
      status: row.status,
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
      processing: row.entries_processing,
      receipts: row.entries_receipts,
      sawing: row.entries_sawing,
    },
    entriesInWindow: row.entries_in_window,
    id: row.change_id,
    rateAfter: row.rate_after,
    rateBefore: row.rate_before,
    recordedAt: row.recorded_at,
    recordedByName: row.recorded_by_name,
    soldSlabsAdjusted: row.sold_slabs_adjusted,
    totalDifference: row.total_difference,
    windowFrom: row.window_from,
    windowTo: row.window_to,
  }));
}

export function mapMasterRateSummary(row: SummaryRow): MasterRateSummary {
  return {
    changeId: row.change_id,
    entries: {
      dressing: row.entries.dressing,
      processing: row.entries.processing,
      receipts: row.entries.receipts,
      sawing: row.entries.sawing,
    },
    from: row.from,
    input: {
      action: row.input.action,
      effectiveOn: row.input.effective_on,
      expectedVersion: row.input.expected_version,
      kind: row.input.kind,
      ownerId: row.input.owner_id,
      periodId: row.input.period_id,
      rate: row.input.rate,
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
 * values are the preview's, unchanged.
 */
export function toMasterRateGuard(guard: MasterRateSummary): Record<string, unknown> {
  return {
    change_id: guard.changeId,
    entries: {
      dressing: guard.entries.dressing,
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
    kind: row.kind,
    ownerId: row.owner_id,
    rate: row.rate,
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
