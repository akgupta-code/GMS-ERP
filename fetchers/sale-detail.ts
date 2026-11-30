import { fetchClient } from "@/lib/api-utils";
import type { SaleDetail } from "@/types/sale-detail";

/**
 * One sale's details sheet, addressed by its `SAL-n` reference: the summary figures, the measurement
 * sheet and the linked booking's dispatch history. The caller's `signal` cancels a stale read.
 */
export function fetchSaleDetail(
  userId: string,
  saleCode: string,
  signal: AbortSignal
): Promise<SaleDetail> {
  return fetchClient(`/api/sales/detail/${encodeURIComponent(saleCode)}`, {
    cache: "no-store",
    headers: { "X-Expected-User-Id": userId },
    signal,
  });
}
