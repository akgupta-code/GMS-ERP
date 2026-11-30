import { fetchClient } from "@/lib/api-utils";
import type { DressingOverview } from "@/types/dressing-overview";

/** The dressing cards and the per-quarry stock table; the caller's `signal` cancels a stale read. */
export function fetchDressingOverview(
  userId: string,
  signal: AbortSignal
): Promise<DressingOverview> {
  return fetchClient("/api/dressing/overview", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
