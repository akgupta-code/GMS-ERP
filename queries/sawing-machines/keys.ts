import type { SawingMachineTableParams } from "@/types/sawing-machine";

export const sawingMachineKeys = {
  all: ["sawing-machines"] as const,
  lists: (userId: string) => [...sawingMachineKeys.all, "list", userId] as const,
  /** The paged master table sits under the list, so a sawing-machine write refreshes both. */
  table: (userId: string, params: SawingMachineTableParams) =>
    [...sawingMachineKeys.lists(userId), "table", params] as const,
};
