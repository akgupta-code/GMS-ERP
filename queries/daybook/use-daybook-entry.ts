import { useQuery } from "@tanstack/react-query";
import { fetchDaybookEntry } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";

/** One entry's sheet, read when it opens. A removed entry fails with the "removed" message. */
export function useDaybookEntry(userId: string, entryId: string | undefined) {
  return useQuery({
    enabled: entryId !== undefined,
    queryFn: ({ signal }) => fetchDaybookEntry(userId, entryId ?? "", signal),
    queryKey: daybookKeys.detail(userId, entryId ?? ""),
  });
}
