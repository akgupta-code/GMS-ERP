import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchBlockPurchaseTable } from "@/fetchers/purchases";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { blockPurchaseKeys } from "@/queries/purchases/keys";
import type { BlockPurchaseTableParams } from "@/types/block-purchases";

/**
 * One page of whole purchase groups for the active search, facets, status tab, date range and
 * sort. The previous page stays on screen while the next request loads.
 */
export function useBlockPurchaseTable(
  userId: string,
  params: BlockPurchaseTableParams,
  enabled = true
) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchBlockPurchaseTable(userId, params, signal),
    queryKey: blockPurchaseKeys.table(userId, params),
  });
}
