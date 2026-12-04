import { useQuery } from "@tanstack/react-query";
import { fetchDaybookFilterOptions } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";

/** The type and author choices the feed and History filter by. */
export function useDaybookFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchDaybookFilterOptions(userId, signal),
    queryKey: daybookKeys.filterOptions(userId),
  });
}
