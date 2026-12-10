"use client";

import { useMemo } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { QUARRY_OPENING_BLOCK_NUMBER_KEY } from "@/constants/block-numbering";
import type { FactorySectionId } from "@/lib/factory/data";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import {
  createEmptyMasterData,
  type MasterData,
  type MasterRecord,
} from "@/lib/masters/master-data";
import { entryDay, type MasterRateSchedule, scheduledRate } from "@/lib/masters/master-schedule";
import { useMasterRateSchedules } from "@/queries/master-rates/use-master-rate-schedules";
import { useDeliveryCharge } from "@/queries/master-values/use-delivery-charge";
import { useMasterRates } from "@/queries/master-values/use-master-rates";
import { useQuarryColours } from "@/queries/master-values/use-quarry-colours";
import type { FactoryFormQuarry } from "@/types/factory-form-context";
import type { MasterRate, MasterRateIds } from "@/types/master-value";

/** The master ids one draft names, grouped by the kind `master_rates` reads. */
function draftRateIds(section: FactorySectionId, draft: FactoryDraft | undefined): MasterRateIds {
  const dressing = new Set<string>();
  const sawing = new Set<string>();
  const lines = new Set<string>();
  const consumables = new Set<string>();
  if (draft) {
    if (section === "pieces") {
      for (const cut of draft.cuts ?? []) {
        if (cut.values.machine) dressing.add(cut.values.machine);
      }
      if (dressing.size === 0 && draft.values.machine) dressing.add(draft.values.machine);
    } else if (section === "sawing" && draft.values.machine) {
      sawing.add(draft.values.machine);
    } else if (section === "processing" && draft.values.machine) {
      lines.add(draft.values.machine);
    }
    if (section === "processing") {
      for (const line of draft.lines) {
        if (line.values.item) consumables.add(line.values.item);
      }
    }
  }
  return {
    consumables: [...consumables],
    dressing: [...dressing],
    lines: [...lines],
    sawing: [...sawing],
  };
}

/**
 * One rate row in the `MasterData` shape the shared helpers already read. `rate` is the rate in force
 * on the entry's day, from the schedule; `undefined` for a member, who receives no rows.
 */
function rateRecord(rate: MasterRate, rateOnDay: string | undefined): MasterRecord {
  if (rate.kind === "dressing") {
    return {
      id: rate.id,
      values: { name: rate.name, ...(rateOnDay === undefined ? {} : { rate: rateOnDay }) },
    };
  }
  if (rate.kind === "sawing") {
    return {
      id: rate.id,
      values: { name: rate.name, ...(rateOnDay === undefined ? {} : { area: rateOnDay }) },
    };
  }
  if (rate.kind === "processing") {
    return { id: rate.id, values: { name: rate.name } };
  }
  return {
    id: rate.id,
    values: {
      name: rate.name,
      ...(rate.unit === null ? {} : { unit: rate.unit }),
      ...(rateOnDay === undefined ? {} : { rate: rateOnDay }),
    },
  };
}

/**
 * The dated rows of the masters one draft names, for its entry previews. Every master is priced on the
 * entry's own day, so changing the date needs no refetch. Members receive no rows. A lot's preview also
 * needs the factory-wide power rows, which are dated and carry no owner id.
 */
export function useDraftRateSchedule(section: FactorySectionId, draft: FactoryDraft | undefined) {
  const userId = useSessionUserId();
  const ids = draftRateIds(section, draft);
  const receiving = section === "receiving";
  return useMasterRateSchedules(userId, {
    carrierId: receiving ? draft?.values.carrier || null : null,
    consumableIds: [...ids.consumables],
    dressingIds: [...ids.dressing],
    power: section === "lots",
    quarryId: receiving ? draft?.values.quarry || null : null,
    sawingIds: [...ids.sawing],
  });
}

function quarryRecord(quarry: FactoryFormQuarry): MasterRecord {
  return {
    id: quarry.quarryId,
    values: {
      abbreviation: quarry.abbreviation,
      ...(quarry.openingNumber === null
        ? {}
        : { [QUARRY_OPENING_BLOCK_NUMBER_KEY]: quarry.openingNumber }),
    },
  };
}

/** Sets the colours a blocks draft offers for its quarry, when the quarry is in the list. */
function addQuarryColours(
  base: MasterData,
  quarryId: string,
  colours: readonly { id: string; name: string }[] | undefined
): void {
  const quarry = base.quarries.find((record) => record.id === quarryId);
  if (quarry && colours) {
    quarry.colours = colours.map((colour) => colour.name);
    quarry.colourIds = colours.map((colour) => colour.id);
  }
}

/** The delivery pair a receipt names, at its charge on the entry's day. */
function addDeliveryPair(
  base: MasterData,
  carrierId: string,
  quarryId: string,
  rows: MasterRateSchedule,
  day: string
): void {
  base.transport.push({
    id: `transport-${carrierId}-${quarryId}`,
    values: {
      carrierId,
      quarryId,
      rate: scheduledRate(rows, "transport", null, day) ?? "",
    },
  });
}

/** Files each picked master row under its category, priced on the entry's day. */
function addPickedRates(
  base: MasterData,
  rates: readonly MasterRate[],
  rows: MasterRateSchedule,
  day: string
): void {
  for (const rate of rates) {
    const record = rateRecord(
      rate,
      rate.kind === "processing" ? undefined : scheduledRate(rows, rate.kind, rate.id, day)
    );
    switch (rate.kind) {
      case "dressing":
        base.dressing.push(record);
        break;
      case "sawing":
        base.sawing.push(record);
        break;
      case "processing":
        base.processing.push(record);
        break;
      default:
        base.stock.push(record);
    }
  }
}

/**
 * The factory-wide power rows, each kept with its own start date. A sawing job is priced on the start
 * of the job, not on the day the whole entry is dated, so `sawingRates` resolves the row that covers
 * its own date.
 */
function addPowerRates(base: MasterData, rows: MasterRateSchedule): void {
  for (const row of rows ?? []) {
    if (row.kind !== "power") {
      continue;
    }
    base.power.push({
      id: row.ownerId,
      values: { effectiveOn: row.effectiveOn, rate: row.rate },
    });
  }
}

/**
 * The small `MasterData` one draft needs, read on demand: the rows it already picked (a name and
 * an administrator-only rate), the delivery pair a receipt names, and the codes of every quarry a
 * block code may be computed for. The shared helpers (`stockRate`, `sawingRates`, `dressingRate`,
 * `currentTransportRate`, the summaries and the production costs) run unchanged over it.
 *
 * `rows` is the draft's dated rows from `useDraftRateSchedule`. The caller reads them once and passes
 * them in, so a component never issues the same read twice.
 */
export function useDraftMasters(
  section: FactorySectionId,
  draft: FactoryDraft | undefined,
  quarries: FactoryFormQuarry[] | undefined,
  rows: MasterRateSchedule
): MasterData {
  const userId = useSessionUserId();
  const ids = draftRateIds(section, draft);
  const rates = useMasterRates(userId, ids);
  const carrierId = section === "receiving" ? (draft?.values.carrier ?? null) : null;
  const quarryId = draft?.values.quarry ?? null;
  // Only the pair's existence: a member sees no rate, so `exists` is the one check every member can make.
  const delivery = useDeliveryCharge(userId, carrierId, section === "receiving" ? quarryId : null);
  const colours = useQuarryColours(userId, section === "blocks" ? quarryId : null);
  const day = entryDay(section, draft?.values);

  return useMemo(() => {
    const base = createEmptyMasterData();
    addPickedRates(base, rates.data ?? [], rows, day);
    addPowerRates(base, rows);

    for (const quarry of quarries ?? []) {
      base.quarries.push(quarryRecord(quarry));
    }
    if (quarryId && !base.quarries.some((record) => record.id === quarryId)) {
      base.quarries.push({ id: quarryId, values: { name: draft?.labels?.quarry ?? "" } });
    }
    if (section === "blocks" && quarryId) {
      addQuarryColours(base, quarryId, colours.data);
    }

    if (carrierId && !base.carriers.some((record) => record.id === carrierId)) {
      base.carriers.push({
        id: carrierId,
        values: { name: draft?.labels?.carrier ?? "" },
      });
    }
    if (delivery.data?.exists && carrierId && quarryId) {
      addDeliveryPair(base, carrierId, quarryId, rows, day);
    }

    return base;
  }, [
    carrierId,
    colours.data,
    day,
    delivery.data,
    draft?.labels,
    quarryId,
    quarries,
    rates.data,
    rows,
    section,
  ]);
}
