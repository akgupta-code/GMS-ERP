import type { ConsumableTableParams } from "@/types/consumable";

export const consumableKeys = {
  all: ["consumables"] as const,
  lists: (userId: string) => [...consumableKeys.all, "list", userId] as const,
  /** The paged master table sits under the list, so a consumable write refreshes both. */
  table: (userId: string, params: ConsumableTableParams) =>
    [...consumableKeys.lists(userId), "table", params] as const,
};
