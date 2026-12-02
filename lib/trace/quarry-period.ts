import { BLOCK_ACTIVITY_PERIOD_OPTIONS } from "@/constants/production-reports";
import type { BlockActivityPeriod, BlockActivityPreset } from "@/types/production-reports";
import { getBlockActivityPeriod } from "@/utils/block-activity-period";

export const DEFAULT_QUARRY_PERIOD: BlockActivityPeriod = {
  preset: "this-month",
  range: null,
};

const PRESETS = new Set(BLOCK_ACTIVITY_PERIOD_OPTIONS.map((option) => option.value));

function isPreset(value: string | null): value is BlockActivityPreset {
  return value !== null && PRESETS.has(value as BlockActivityPreset);
}

interface SearchReader {
  get: (key: string) => string | null;
}

export interface TraceQuarryPeriod {
  from: string | null;
  period: BlockActivityPeriod;
  to: string | null;
}

/** The URL's period, with the default resolved to its dates but left out of the URL. */
export function quarryPeriodFromParams(search: SearchReader): TraceQuarryPeriod {
  const from = search.get("from");
  const to = search.get("to");
  const preset = search.get("period");
  if (from !== null || to !== null) {
    return {
      from,
      period: {
        preset: isPreset(preset) ? preset : "custom",
        range: from !== null && to !== null ? { from, to } : null,
      },
      to,
    };
  }
  const period: BlockActivityPeriod = isPreset(preset)
    ? { preset, range: null }
    : DEFAULT_QUARRY_PERIOD;
  const range = quarryPeriodRange(period);
  return { from: range?.from ?? null, period, to: range?.to ?? null };
}

/** The dates a period sends: the stored range, or the preset resolved for today. */
export function quarryPeriodRange(period: BlockActivityPeriod) {
  if (period.preset === "all-time") return null;
  if (period.preset === "custom") return period.range;
  return period.range ?? getBlockActivityPeriod(period.preset).range;
}
