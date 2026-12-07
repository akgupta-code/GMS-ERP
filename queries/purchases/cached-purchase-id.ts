import type { QueryClient } from "@tanstack/react-query";
import { blockPurchaseKeys } from "@/queries/purchases/keys";
import type { BlockPurchaseTablePage } from "@/types/block-purchases";

/** The purchase a cached block-purchase table page already names for this block, if one is open. */
export function cachedPurchaseId(
  queryClient: QueryClient,
  userId: string,
  blockCode: string
): string | undefined {
  for (const [, page] of queryClient.getQueriesData<BlockPurchaseTablePage>({
    queryKey: blockPurchaseKeys.list(userId),
  })) {
    const row = page?.rows.find((item) => item.blockCode === blockCode);
    if (row) return row.purchaseId;
  }
  return undefined;
}
