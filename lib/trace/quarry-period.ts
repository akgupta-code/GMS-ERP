import { z } from "zod";
import { TRACE_PATH } from "@/constants/erp-navigation";
import { BLOCK_ACTIVITY_PERIOD_OPTIONS } from "@/constants/production-reports";
import type { BlockActivityPeriod, BlockActivityPreset } from "@/types/production-reports";
import type { TraceQuarrySelection } from "@/types/trace";
import { getBlockActivityPeriod, storedBlockActivityPeriod } from "@/utils/block-activity-period";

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

/** A URL that names only one of `from` and `to` is not a range; the page falls back to the default period. */
export function hasPartialQuarryRange(search: SearchReader): boolean {
  return (search.get("from") === null) !== (search.get("to") === null);
}

/** The URL's quarry id; anything that is not a quarry id reads as all quarries. */
export function quarryIdFromParams(search: SearchReader): string {
  const quarry = (search.get("quarry") ?? "").trim();
  return z.uuid().safeParse(quarry).success ? quarry : "";
}

/** The URL's period, with the default resolved to its dates but left out of the URL. */
export function quarryPeriodFromParams(search: SearchReader): TraceQuarryPeriod {
  const from = search.get("from");
  const to = search.get("to");
  const preset = search.get("period");
  if (from !== null && to !== null) {
    return {
      from,
      period: { preset: isPreset(preset) ? preset : "custom", range: { from, to } },
      to,
    };
  }
  const period: BlockActivityPeriod =
    isPreset(preset) && hasPartialQuarryRange(search) === false && preset !== "custom"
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

/** The trace URL for a quarry scope: the period always names its preset, and its dates unless all-time. */
export function quarryPeriodHref(quarry: string, period: BlockActivityPeriod): string {
  const params = new URLSearchParams();
  if (quarry !== "") params.set("quarry", quarry);
  params.set("period", period.preset);
  const range = quarryPeriodRange(period);
  if (range) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  return `${TRACE_PATH}?${params}`;
}

/** The URL's quarry scope as a remembered choice; null when its period preset is not one the page knows. */
export function quarrySelectionFromParams(search: SearchReader): TraceQuarrySelection | null {
  const preset = search.get("period");
  if (preset !== null && !isPreset(preset)) return null;
  return {
    period: storedBlockActivityPeriod(quarryPeriodFromParams(search).period),
    quarry: quarryIdFromParams(search),
  };
}
