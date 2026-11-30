import { fetchClient } from "@/lib/api-utils";
import type { LotDetail } from "@/types/lot-detail";

/**
 * One lot's sheet figures. The caller's `signal` cancels a stale read, so closing the sheet or
 * selecting another lot never leaves a late answer behind.
 */
export function fetchLotDetail(
  userId: string,
  lotCode: string,
  signal: AbortSignal
): Promise<LotDetail> {
  return fetchClient(`/api/lots/detail/${encodeURIComponent(lotCode)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
