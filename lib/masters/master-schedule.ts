import { factoryDayKey } from "@/lib/daybook/factory-time";
import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { updateRateIdentity } from "@/lib/masters/master-costs";
import { rateOn } from "@/lib/masters/master-rates";
import type { MasterRateSchedulePeriod, RatedMasterKind } from "@/types/master-rate";

/** The dated rows a draft's masters read; `undefined` while they are loading. */
export type MasterRateSchedule = readonly MasterRateSchedulePeriod[] | undefined;

/** The draft field whose day prices each entry. Sections without one price on today. */
const ENTRY_DATE_KEYS: Partial<Record<FactorySectionId, string>> = {
  pieces: "dressed",
  processing: "started",
  receiving: "received",
  sawing: "in",
};

function dayPart(value: string | undefined): string {
  return (value ?? "").slice(0, 10);
}

/** The `YYYY-MM-DD` day an entry is dated on, from its own date field. */
export function entryDay(
  section: FactorySectionId,
  values: Record<string, string> | undefined
): string {
  const key = ENTRY_DATE_KEYS[section];
  return key ? dayPart(values?.[key]) : factoryDayKey();
}

function periodsOf(
  schedule: readonly MasterRateSchedulePeriod[],
  kind: RatedMasterKind,
  ownerId: string | null
): MasterRateSchedulePeriod[] {
  return schedule.filter(
    (row) => row.kind === kind && (ownerId === null || row.ownerId === ownerId)
  );
}

/**
 * The rate in force on `day` for one master, as `app_private.master_rate_on` resolves it. A transport
 * pair passes `null` as its owner: the schedule holds only the pair the draft named.
 */
export function scheduledRate(
  schedule: MasterRateSchedule,
  kind: RatedMasterKind,
  ownerId: string | null,
  day: string
): string | undefined {
  if (schedule === undefined) {
    return undefined;
  }
  return rateOn(periodsOf(schedule, kind, ownerId), day)?.rate;
}

function samePeriod(
  schedule: readonly MasterRateSchedulePeriod[],
  kind: RatedMasterKind,
  ownerId: string | null,
  from: string,
  to: string
): boolean {
  const periods = periodsOf(schedule, kind, ownerId);
  return rateOn(periods, from)?.effectiveOn === rateOn(periods, to)?.effectiveOn;
}

/**
 * A date edit keeps each saved row's stored rate only while its master's rate in force is the same
 * on the day before and the day after. A row whose period changed loses the stored rate, so the
 * schedule prices it on the new day. Until the schedule loads nothing is known, so every stored rate
 * is dropped. A master changed in the same edit is already handled by `updateRateIdentity`.
 */
export function withDateRates(
  section: FactorySectionId,
  before: FactoryDraft,
  after: FactoryDraft,
  schedule: MasterRateSchedule
): FactoryDraft {
  const key = ENTRY_DATE_KEYS[section];
  if (!key) {
    return after;
  }
  const from = dayPart(before.values[key]);
  const to = dayPart(after.values[key]);
  if (from === to) {
    return after;
  }
  const kept = (kind: RatedMasterKind, ownerId: string | null) =>
    schedule !== undefined && samePeriod(schedule, kind, ownerId, from, to);
  switch (section) {
    case "pieces":
      return after.cuts === undefined
        ? after
        : {
            ...after,
            cuts: after.cuts.map((cut) =>
              kept("dressing", cut.values.machine)
                ? cut
                : {
                    ...cut,
                    values: updateRateIdentity(cut.values, "machine", cut.values.machine),
                  }
            ),
          };
    case "sawing":
      return kept("sawing", after.values.machine)
        ? after
        : {
            ...after,
            values: updateRateIdentity(after.values, "machine", after.values.machine),
          };
    case "processing":
      return {
        ...after,
        lines: after.lines.map((line) =>
          kept("consumable", line.values.item)
            ? line
            : { ...line, values: updateRateIdentity(line.values, "item", line.values.item) }
        ),
      };
    case "receiving":
      return kept("transport", null)
        ? after
        : {
            ...after,
            values: updateRateIdentity(after.values, "carrier", after.values.carrier),
          };
    default:
      return after;
  }
}
