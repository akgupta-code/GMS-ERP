import { fetchClient } from "@/lib/api-utils";
import type { MasterCategoryCount } from "@/types/master-counts";

/** The nine master category counts the directory shows. */
export function fetchMasterCounts(userId: string): Promise<MasterCategoryCount[]> {
  return fetchClient("/api/masters/counts", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
  });
}
