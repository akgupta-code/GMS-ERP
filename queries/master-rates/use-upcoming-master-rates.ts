import { useQueries } from "@tanstack/react-query";
import { fetchMasterRateSchedules } from "@/fetchers/master-rates";
import { factoryDayKey } from "@/lib/daybook/factory-time";
import type { MasterCategory, MasterRecord, UpcomingMasterRate } from "@/lib/masters/master-data";
import { masterRateKeys } from "@/queries/master-rates/keys";
import { useMasterRateSchedules } from "@/queries/master-rates/use-master-rate-schedules";
import { MASTER_VALUE_STALE_TIME_MS } from "@/queries/master-values/use-quarry-colours";
import type {
  MasterRateSchedulePeriod,
  MasterRateScheduleQuery,
  RatedMasterKind,
} from "@/types/master-rate";

/** The master categories that carry a dated rate, and the kind their rows are read as. */
const RATE_KIND_BY_CATEGORY: Partial<Record<MasterCategory, RatedMasterKind>> = {
  dressing: "dressing",
  sawing: "sawing",
  stock: "consumable",
  transport: "transport",
};

const NO_RECORDS: readonly MasterRecord[] = [];

const NO_SCHEDULE: MasterRateScheduleQuery = {
  carrierId: null,
  consumableIds: [],
  dressingIds: [],
  power: false,
  quarryId: null,
  sawingIds: [],
};

/** The earliest row of one owner that starts after `today`, as `YYYY-MM-DD` text compares. */
function nextScheduledRate(
  rows: readonly MasterRateSchedulePeriod[],
  ownerId: string,
  today: string
): UpcomingMasterRate | undefined {
  let next: MasterRateSchedulePeriod | undefined;
  for (const row of rows) {
    if (
      row.ownerId === ownerId &&
      row.effectiveOn > today &&
      (next === undefined || row.effectiveOn < next.effectiveOn)
    ) {
      next = row;
    }
  }
  return next ? { effectiveOn: next.effectiveOn, rate: next.rate } : undefined;
}

/** A transport rate's carrier and quarry: the one pair the schedule read takes. */
function pairSchedule(record: MasterRecord): MasterRateScheduleQuery {
  return {
    ...NO_SCHEDULE,
    carrierId: record.values.carrierId || null,
    quarryId: record.values.quarryId || null,
  };
}

/**
 * The visible records of one master table, each with the rate that starts next after today when it
 * has one. The dressing, sawing and consumable tables read their rows in one call. A transport rate
 * names one carrier and quarry, so each visible pair is read on its own. Only administrators receive
 * rows, so a member sees no markers.
 */
export function useUpcomingMasterRates(
  userId: string,
  category: MasterCategory,
  records: readonly MasterRecord[] | undefined
): MasterRecord[] {
  const rows = records ?? NO_RECORDS;
  const kind = RATE_KIND_BY_CATEGORY[category];
  const ids = kind === undefined || kind === "transport" ? [] : rows.map((record) => record.id);
  const listed = useMasterRateSchedules(userId, {
    ...NO_SCHEDULE,
    consumableIds: kind === "consumable" ? ids : [],
    dressingIds: kind === "dressing" ? ids : [],
    sawingIds: kind === "sawing" ? ids : [],
  });
  const pairs = kind === "transport" ? rows.map(pairSchedule) : [];
  // A failed pair simply shows no marker, so it is not retried and keeps the shared master staleness.
  const paired = useQueries({
    queries: pairs.map((query) => ({
      enabled: query.carrierId !== null && query.quarryId !== null,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchMasterRateSchedules(userId, query, signal),
      queryKey: masterRateKeys.schedule(userId, query),
      retry: false,
      staleTime: MASTER_VALUE_STALE_TIME_MS,
    })),
  });
  const schedules =
    kind === "transport" ? paired.flatMap((query) => query.data ?? []) : (listed.data ?? []);
  const today = factoryDayKey();
  return rows.map((record) => {
    const upcoming = nextScheduledRate(schedules, record.id, today);
    return upcoming ? { ...record, upcoming } : record;
  });
}
