import { useQuery } from "@tanstack/react-query";
import { STAGE_COUNTS_REFETCH_MS } from "@/constants/query-cache";
import { fetchStageCounts } from "@/fetchers/stage-counts";
import { stageCountKeys } from "@/queries/stage-counts/keys";
import type { StageSectionCounts } from "@/types/stage-counts";

/**
 * The sidebar and page badge counts. They poll while the tab is visible (React Query pauses a
 * background tab by default) and every factory write invalidates the key.
 */
export function useStageCounts(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchStageCounts(userId, signal),
    queryKey: stageCountKeys.current(userId),
    refetchInterval: STAGE_COUNTS_REFETCH_MS,
    select: (counts): StageSectionCounts => ({ ...counts, sales: 0, slabs: 0 }),
  });
}
