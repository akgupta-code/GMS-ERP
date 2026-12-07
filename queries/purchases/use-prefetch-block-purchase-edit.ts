"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchPurchaseEdit, fetchPurchaseFormContext } from "@/fetchers/purchases";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { cachedPurchaseId } from "@/queries/purchases/cached-purchase-id";
import { purchaseEditKeys, purchaseFormKeys } from "@/queries/purchases/keys";

/**
 * Starts a block purchase's edit reads when its row's Actions menu opens: the purchase the list row
 * names, under the key the edit source reads first, and the quarry list the form validates against.
 * A block the list does not hold is left to the edit route, which reads it by block code.
 */
export function usePrefetchBlockPurchaseEdit(userId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (blockCode: string) => {
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchPurchaseFormContext(userId, signal),
        queryKey: purchaseFormKeys.current(userId),
      });
      const purchaseId = cachedPurchaseId(queryClient, userId, blockCode);
      if (purchaseId === undefined) return;
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchPurchaseEdit(userId, purchaseId, signal),
        queryKey: purchaseEditKeys.purchase(userId, purchaseId),
        staleTime: EDIT_READ_STALE_TIME_MS,
      });
    },
    [queryClient, userId]
  );
}
