import { fetchClient } from "@/lib/api-utils";
import type { PagedOptions } from "@/types/paged-options";
import type { ReceivingBlockCandidate } from "@/types/receipt";

/**
 * One page of the receiving form's block list: the unreceived blocks of `quarry`, ordered
 * `purchase_number desc, block_position`, filtered by `search` on the server. The route already
 * returns the client's row shape, so this passes it through.
 */
export function fetchReceivingBlockCandidates(
  userId: string,
  quarry: string,
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
): Promise<PagedOptions<ReceivingBlockCandidate>> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    quarry,
    search,
  });
  return fetchClient<PagedOptions<ReceivingBlockCandidate>>(
    `/api/receipts/block-candidates?${query}`,
    {
      cache: "no-store",
      headers: { "X-Expected-User-Id": userId },
      signal,
    }
  );
}
