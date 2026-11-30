import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchBlocksOverview } from "@/fetchers/blocks-overview";
import { blocksOverviewKeys } from "@/queries/blocks-overview/keys";
import type { BlocksOverviewRange } from "@/types/blocks-overview";

/**
 * The block overview for the active activity range. A period change keeps the previous figures
 * on screen while the new range loads.
 */
export function useBlocksOverview(userId: string, range: BlocksOverviewRange) {
  return useQuery({
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchBlocksOverview(userId, range, signal),
    queryKey: blocksOverviewKeys.range(userId, range),
  });
}
