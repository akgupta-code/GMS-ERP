import { fetchClient } from "@/lib/api-utils";
import type { InventoryOverview } from "@/types/inventory-overview";

/**
 * The `/lots` cards: the polished blocks waiting to be organised and, for an administrator, the
 * lots with no quote. The caller's `signal` cancels a stale read.
 */
export function fetchInventoryOverview(
  userId: string,
  signal: AbortSignal
): Promise<InventoryOverview> {
  return fetchClient("/api/lots/overview", {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
