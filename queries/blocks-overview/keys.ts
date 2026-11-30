import type { BlocksOverviewRange } from "@/types/blocks-overview";

function bounds(range: BlocksOverviewRange): [string | null, string | null] {
  return range ? [range.from, range.to] : [null, null];
}

export const blocksOverviewKeys = {
  all: ["blocks-overview"] as const,
  /** Every range read for the member, the write-invalidation target. */
  current: (userId: string) => [...blocksOverviewKeys.all, "current", userId] as const,
  range: (userId: string, range: BlocksOverviewRange) =>
    [...blocksOverviewKeys.current(userId), ...bounds(range)] as const,
};
