import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchBlocksOverview } from "@/fetchers/blocks-overview";
import { blocksOverviewKeys } from "@/queries/blocks-overview/keys";
import type { BlocksOverviewRange } from "@/types/blocks-overview";

/**
 * The block overview for the active activity range. A period change keeps the previous figures
 * on screen while the new range loads; `enabled` holds the first read until the stored range loads.
 */
export function useBlocksOverview(userId: string, range: BlocksOverviewRange, enabled = true) {
  return useQuery({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchBlocksOverview(userId, range, signal),
    queryKey: blocksOverviewKeys.range(userId, range),
  });
}
