import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchReceiptTable } from "@/fetchers/receipts";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { receiptKeys } from "@/queries/receipts/keys";
import type { ReceiptTableParams } from "@/types/receipt";

/**
 * One page of the receipts table for the active search, facets, date range and page. The
 * previous page stays on screen while the next request loads.
 */
export function useReceiptTable(userId: string, params: ReceiptTableParams, enabled = true) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchReceiptTable(userId, params, signal),
    queryKey: receiptKeys.tablePage(userId, params),
  });
}
