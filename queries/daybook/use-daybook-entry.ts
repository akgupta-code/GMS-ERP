import { useQuery } from "@tanstack/react-query";
import { QUERY_STALE_TIME_MS } from "@/constants/query-cache";
import { fetchDaybookEntry } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";

/**
 * One entry's sheet, read when it opens. An administrator's read is always fresh: the view it records
 * must follow a read of the content they are viewing, and the changed-after-view check needs it. An
 * employee reuses a read that is within the app's stale time. A removed entry fails with the "removed" message.
 */
export function useDaybookEntry(userId: string, entryId: string | undefined, isAdmin: boolean) {
  return useQuery({
    enabled: entryId !== undefined,
    queryFn: ({ signal }) => fetchDaybookEntry(userId, entryId ?? "", signal),
    queryKey: daybookKeys.detail(userId, entryId ?? ""),
    staleTime: isAdmin ? 0 : QUERY_STALE_TIME_MS,
  });
}
