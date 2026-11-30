import { fetchClient } from "@/lib/api-utils";
import type { ProcessingDetail } from "@/types/processing-detail";

/**
 * One processing entry's sheet figures. The caller's `signal` cancels a stale read, so closing
 * the sheet or selecting another entry never leaves a late answer behind.
 */
export function fetchProcessingDetail(
  userId: string,
  processingCode: string,
  signal: AbortSignal
): Promise<ProcessingDetail> {
  return fetchClient(`/api/processing/detail/${encodeURIComponent(processingCode)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
