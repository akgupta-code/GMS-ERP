import { fetchClient } from "@/lib/api-utils";
import type { StageCounts } from "@/types/stage-counts";

/** The badge counts come from one database read; the caller's `signal` cancels a stale request. */
export function fetchStageCounts(userId: string, signal: AbortSignal): Promise<StageCounts> {
  return fetchClient("/api/stage-counts", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
