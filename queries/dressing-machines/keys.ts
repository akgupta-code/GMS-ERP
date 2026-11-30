import type { DressingMachineTableParams } from "@/types/dressing-machine";

export const dressingMachineKeys = {
  all: ["dressing-machines"] as const,
  lists: (userId: string) => [...dressingMachineKeys.all, "list", userId] as const,
  /** The paged master table sits under the list, so a dressing-machine write refreshes both. */
  table: (userId: string, params: DressingMachineTableParams) =>
    [...dressingMachineKeys.lists(userId), "table", params] as const,
};
