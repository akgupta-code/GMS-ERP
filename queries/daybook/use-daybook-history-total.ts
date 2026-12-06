import { useQuery } from "@tanstack/react-query";
import { fetchDaybookHistory } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";

/** The number of done entries, unfiltered. Clear history is enabled while it is above zero. */
export function useDaybookHistoryTotal(userId: string) {
  return useQuery({
    queryFn: ({ signal }) =>
      fetchDaybookHistory(
        userId,
        {
          authorId: null,
          from: null,
          page: 1,
          pageSize: 1,
          search: "",
          to: null,
          typeKey: null,
        },
        signal
      ),
    queryKey: daybookKeys.historyTotal(userId),
    select: (page) => page.total,
  });
}
