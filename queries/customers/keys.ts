import type { CustomerTableParams } from "@/types/customer";

export const customerKeys = {
  all: ["customers"] as const,
  lists: (userId: string) => [...customerKeys.all, "list", userId] as const,
  /** The paged master table sits under the list, so a customer write refreshes both. */
  table: (userId: string, params: CustomerTableParams) =>
    [...customerKeys.lists(userId), "table", params] as const,
};
