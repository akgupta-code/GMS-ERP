import { fetchClient } from "@/lib/api-utils";
import type { BlocksOverview, BlocksOverviewRange } from "@/types/blocks-overview";

/**
 * The block overview's activity figures and all-dates gantry stock in one read. A null range
 * asks for all time; the caller's `signal` cancels a stale period.
 */
export function fetchBlocksOverview(
  userId: string,
  range: BlocksOverviewRange,
  signal: AbortSignal
): Promise<BlocksOverview> {
  const params = new URLSearchParams();
  if (range) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  const suffix = params.size > 0 ? `?${params}` : "";
  return fetchClient(`/api/blocks/overview${suffix}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
