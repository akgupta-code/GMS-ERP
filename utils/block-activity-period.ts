import { endOfMonth, format, isValid, parseISO, startOfMonth, subDays, subMonths } from "date-fns";
import { BLOCK_ACTIVITY_PERIOD_OPTIONS, MONTH_PATTERN } from "@/constants/production-reports";
import { factoryDayKey } from "@/lib/daybook/factory-time";
import type {
  ActivityDateRange,
  BlockActivityPeriod,
  BlockActivityPreset,
} from "@/types/production-reports";

export function parseActivityDate(value: string): Date | undefined {
  const date = parseISO(value);
  return isValid(date) && format(date, "yyyy-MM-dd") === value ? date : undefined;
}

/** Today's factory day (Asia/Kolkata) as a calendar date, so presets never follow the device clock. */
export function factoryToday(): Date {
  return parseActivityDate(factoryDayKey()) ?? new Date();
}

export function getMonthActivityRange(month: string): ActivityDateRange | null {
  if (!MONTH_PATTERN.test(month)) return null;
  const from = parseActivityDate(`${month}-01`);
  return from
    ? { from: format(from, "yyyy-MM-dd"), to: format(endOfMonth(from), "yyyy-MM-dd") }
    : null;
}

export function getBlockActivityPeriod(
  preset: BlockActivityPreset,
  today = factoryToday()
): BlockActivityPeriod {
  if (preset === "all-time") return { preset, range: null };
  let from = startOfMonth(today);
  let to = today;
  if (preset === "last-month" || preset === "last-three-months") {
    from = startOfMonth(subMonths(today, preset === "last-month" ? 1 : 3));
    to = endOfMonth(subMonths(today, 1));
  } else if (preset === "last-30-days") {
    from = subDays(today, 29);
  } else if (preset === "month") {
    to = endOfMonth(today);
  }
  return { preset, range: { from: format(from, "yyyy-MM-dd"), to: format(to, "yyyy-MM-dd") } };
}

export function isValidActivityPeriod(period: BlockActivityPeriod): boolean {
  if (period.preset === "all-time") return period.range === null;
  const { range } = period;
  return Boolean(
    range && parseActivityDate(range.from) && parseActivityDate(range.to) && range.from <= range.to
  );
}

/** The period a stored choice restores: relative presets resolve against today, dates are kept. */
export function restoreBlockActivityPeriod(stored: BlockActivityPeriod): BlockActivityPeriod {
  if (stored.preset === "month" || stored.preset === "custom") return stored;
  return getBlockActivityPeriod(stored.preset);
}

/** What a chosen period stores: dates only for a month or custom range, so relative presets stay current. */
export function storedBlockActivityPeriod(period: BlockActivityPeriod): BlockActivityPeriod {
  if (period.preset === "month" || period.preset === "custom") return period;
  return { preset: period.preset, range: null };
}

export function formatActivityRange(range: ActivityDateRange): string {
  const from = parseActivityDate(range.from);
  const to = parseActivityDate(range.to);
  if (!(from && to)) return "Custom range";
  if (range.from === range.to) return format(from, "d MMM yyyy");
  const fromFormat = from.getFullYear() === to.getFullYear() ? "d MMM" : "d MMM yyyy";
  return `${format(from, fromFormat)} – ${format(to, "d MMM yyyy")}`;
}

export function formatBlockActivityPeriod(period: BlockActivityPeriod): string {
  if (period.preset === "month" && period.range) {
    const from = parseActivityDate(period.range.from);
    if (from) return format(from, "MMMM yyyy");
  }
  if (period.preset === "custom" && period.range) return formatActivityRange(period.range);
  return (
    BLOCK_ACTIVITY_PERIOD_OPTIONS.find((option) => option.value === period.preset)?.label ??
    "Date range"
  );
}
