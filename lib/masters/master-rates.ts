import { FIRST_RATE_DATE } from "@/constants/master-rates";
import type { MasterRatePeriod, MasterRateSummary, RatedMasterKind } from "@/types/master-rate";
import { formatDisplayDate } from "@/utils/format-date";
import { formatCost } from "@/utils/format-money";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const RATE_BASE_PATHS: Record<RatedMasterKind, string> = {
  consumable: "/api/consumables",
  dressing: "/api/dressing-machines",
  power: "/api/power-cost",
  sawing: "/api/sawing-machines",
  transport: "/api/transport-rates",
};

/**
 * The rate in force on `date`: the row with the greatest `effectiveOn` on or before it, as
 * `app_private.master_rate_on` resolves it. `null` when no row starts by then. Pass one master's
 * rows; dates are `YYYY-MM-DD`, which compare in calendar order as text.
 */
export function rateOn<T extends { effectiveOn: string }>(
  periods: readonly T[],
  date: string
): T | null {
  if (!ISO_DATE_PATTERN.test(date)) {
    return null;
  }
  let found: T | null = null;
  for (const period of periods) {
    if (period.effectiveOn <= date && (found === null || period.effectiveOn > found.effectiveOn)) {
      found = period;
    }
  }
  return found;
}

/** The `/api` path of one master's rate endpoints; `preview` and `apply` are suffixes of it. */
export function masterRatePath(kind: RatedMasterKind, ownerId: string): string {
  // Power is one factory-wide master, so its route names no owner.
  if (kind === "power") {
    return `${RATE_BASE_PATHS.power}/rates`;
  }
  return `${RATE_BASE_PATHS[kind]}/${ownerId}/rates`;
}

type MasterRatePreviewFigures = Pick<
  MasterRateSummary,
  "entries" | "from" | "soldSlabs" | "to" | "totalDifference"
>;

/**
 * The reprice sentence of a change, e.g. "This reprices 14 entries from 01 Nov 2026." Entries count
 * the rates that move, not the window.
 */
export function formatMasterRepriceSentence(figures: MasterRatePreviewFigures): string {
  const { entries } = figures;
  const repriced =
    entries.dressing + entries.sawing + entries.power + entries.processing + entries.receipts;
  return repriceSentence(repriced, figures.from, figures.to);
}

/** The sold-slab sentence of a change, e.g. "3 sold slabs keep their sale cost (₹420 difference)." */
export function formatMasterSoldSlabSentence(figures: MasterRatePreviewFigures): string {
  return soldSlabSentence(figures.soldSlabs, figures.totalDifference);
}

/** True for the first rate's date, whose row applies from the start and whose date cannot change. */
export function isFirstRateDate(date: string): boolean {
  return date === FIRST_RATE_DATE;
}

/**
 * A period's span as the rate screens write it: "05 Dec 2026 – now" for the current period,
 * "from 15 Dec 2026" for a scheduled one, and "From the start – 04 Dec 2026" for the floor.
 */
export function periodSpan(
  period: Pick<MasterRatePeriod, "effectiveOn" | "effectiveTo" | "status">
): string {
  if (period.status === "scheduled") {
    return `from ${formatDisplayDate(period.effectiveOn)}`;
  }
  const start = isFirstRateDate(period.effectiveOn)
    ? "From the start"
    : formatDisplayDate(period.effectiveOn);
  const end = period.effectiveTo === null ? "now" : formatDisplayDate(period.effectiveTo);
  return `${start} – ${end}`;
}

function repriceSentence(count: number, from: string, to: string | null): string {
  if (count === 0) {
    return "This reprices no entries.";
  }
  const noun = count === 1 ? "entry" : "entries";
  const start = isFirstRateDate(from) ? "the start" : formatDisplayDate(from);
  const window = to === null ? start : `${start} to ${formatDisplayDate(to)}`;
  return `This reprices ${count} ${noun} from ${window}.`;
}

function soldSlabSentence(count: number, totalDifference: string): string {
  if (count === 0) {
    return "No sold slabs are affected.";
  }
  const difference = formatCost(totalDifference);
  if (count === 1) {
    return `1 sold slab keeps its sale cost (${difference} difference).`;
  }
  return `${count} sold slabs keep their sale cost (${difference} difference).`;
}
