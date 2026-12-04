import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchDaybookHistory } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";
import type { DaybookHistoryParams } from "@/types/daybook";

/** One History page. The previous page stays on screen while the next one loads. */
export function useDaybookHistory(userId: string, params: DaybookHistoryParams) {
  return useQuery({
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchDaybookHistory(userId, params, signal),
    queryKey: daybookKeys.historyPage(userId, params),
  });
}
