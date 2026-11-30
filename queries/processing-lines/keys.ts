import type { ProcessingLineTableParams } from "@/types/processing-line";

export const processingLineKeys = {
  all: ["processing-lines"] as const,
  lists: (userId: string) => [...processingLineKeys.all, "list", userId] as const,
  /** The paged master table sits under the list, so a processing-line write refreshes both. */
  table: (userId: string, params: ProcessingLineTableParams) =>
    [...processingLineKeys.lists(userId), "table", params] as const,
};
