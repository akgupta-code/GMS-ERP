import type { QuarryTableParams } from "@/types/quarry";

export const quarryKeys = {
  all: ["quarries"] as const,
  lists: (userId: string) => [...quarryKeys.all, "list", userId] as const,
  /** The paged master table sits under the list, so a quarry write refreshes both. */
  table: (userId: string, params: QuarryTableParams) =>
    [...quarryKeys.lists(userId), "table", params] as const,
};
