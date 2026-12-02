import { z } from "zod";
import { MONTH_PATTERN } from "@/constants/production-reports";
import { SESSION_STATE_STORAGE_VERSION } from "@/constants/session-state";
import type { ProcessingOverviewPeriod } from "@/types/processing-overview";
import type { BlockActivityPeriod, BlockActivityPreset } from "@/types/production-reports";
import { getMonthActivityRange, isValidActivityPeriod } from "@/utils/block-activity-period";
import type { TableSort } from "@/utils/table-sort";

export type SettingsTab = "profile" | "people" | "invites";
export type ContractorTab = "ledger" | "payments" | "rates";

/** The stored envelope: the user's values, checked before any of them is read. */
export const sessionStateEnvelopeSchema = z.object({
  values: z.record(z.string(), z.unknown()),
  version: z.literal(SESSION_STATE_STORAGE_VERSION),
});

const blockPresetSchema: z.ZodType<BlockActivityPreset> = z.enum([
  "this-month",
  "last-month",
  "last-three-months",
  "last-30-days",
  "all-time",
  "month",
  "custom",
]);

const storedRangeSchema = z.object({ from: z.string(), to: z.string() });

/** A month or custom range must be a real range; relative presets store no dates. */
function isStoredBlockPeriodValid(period: BlockActivityPeriod): boolean {
  if (period.preset === "month") {
    const range = period.range ? getMonthActivityRange(period.range.from.slice(0, 7)) : null;
    return range !== null && range.from === period.range?.from && range.to === period.range?.to;
  }
  if (period.preset === "custom") return isValidActivityPeriod(period);
  return period.range === null;
}

export const blockActivityPeriodSchema: z.ZodType<BlockActivityPeriod> = z
  .object({ preset: blockPresetSchema, range: storedRangeSchema.nullable() })
  .refine(isStoredBlockPeriodValid);

export const processingRecentRangeSchema: z.ZodType<ProcessingOverviewPeriod> = z.enum([
  "latest",
  "today",
]);

export const contractorTabSchema: z.ZodType<ContractorTab> = z.enum([
  "ledger",
  "payments",
  "rates",
]);

export const contractorMonthSchema: z.ZodType<string | null> = z
  .string()
  .regex(MONTH_PATTERN)
  .nullable();

export const contractorHistoryOpenSchema: z.ZodType<boolean> = z.boolean();

export const adminSettingsTabSchema: z.ZodType<SettingsTab> = z.enum([
  "profile",
  "people",
  "invites",
]);

export const employeeSettingsTabSchema: z.ZodType<SettingsTab> = z.enum(["profile"]);

/** A table's sort, valid only for the columns the table sorts by. */
export function tableSortSchema(
  sortIds: readonly [string, ...string[]]
): z.ZodType<TableSort | null> {
  return z
    .object({
      direction: z.enum(["ascending", "descending"]),
      id: z.enum(sortIds),
    })
    .nullable();
}
