import type { TransportRateTableParams } from "@/types/transport-rate";

export const transportRateKeys = {
  all: ["transport-rates"] as const,
  lists: (userId: string) => [...transportRateKeys.all, "list", userId] as const,
  /** The paged master table sits under the list, so a rate write refreshes both. */
  table: (userId: string, params: TransportRateTableParams) =>
    [...transportRateKeys.lists(userId), "table", params] as const,
};
