import type { CarrierTableParams } from "@/types/carrier";

export const carrierKeys = {
  all: ["carriers"] as const,
  lists: (userId: string) => [...carrierKeys.all, "list", userId] as const,
  /** The paged master table sits under the list, so a carrier write refreshes both. */
  table: (userId: string, params: CarrierTableParams) =>
    [...carrierKeys.lists(userId), "table", params] as const,
};
