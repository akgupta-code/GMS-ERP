import type { MasterRateScheduleQuery, RatedMasterKind } from "@/types/master-rate";

/** Ids in a schedule query are a set: order does not change the rows, so the key sorts them. */
function scheduleKeyPart(query: MasterRateScheduleQuery) {
  return {
    carrierId: query.carrierId,
    consumableIds: [...query.consumableIds].sort(),
    dressingIds: [...query.dressingIds].sort(),
    power: query.power,
    quarryId: query.quarryId,
    sawingIds: [...query.sawingIds].sort(),
  };
}

export const masterRateKeys = {
  all: ["master-rates"] as const,
  /** Every master's history, for the invalidation that a rate change runs. */
  histories: (userId: string) => [...masterRateKeys.all, "history", userId] as const,
  /** One master's paged history: its pages cache under this key. */
  history: (userId: string, kind: RatedMasterKind, ownerId: string) =>
    [...masterRateKeys.histories(userId), kind, ownerId, "pages"] as const,
  /** A date's period lookup, for a date outside the loaded pages. */
  periodOn: (userId: string, kind: RatedMasterKind, ownerId: string, day: string) =>
    [...masterRateKeys.histories(userId), kind, ownerId, "on", day] as const,
  saleCost: (userId: string, saleId: string) =>
    [...masterRateKeys.saleCostNotes(userId), saleId] as const,
  /** Every open sale's cost notes. */
  saleCostNotes: (userId: string) => [...masterRateKeys.all, "sale-cost-notes", userId] as const,
  schedule: (userId: string, query: MasterRateScheduleQuery) =>
    [...masterRateKeys.schedules(userId), scheduleKeyPart(query)] as const,
  schedules: (userId: string) => [...masterRateKeys.all, "schedules", userId] as const,
};
