"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchReceivingFormContext } from "@/fetchers/receipts";
import { createFactoryFormContext } from "@/lib/factory/form-context";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { receivingFormKeys } from "@/queries/receipts/keys";

/**
 * Starts a receipt editor's two reads when its row's Actions menu opens, with the keys and fetches
 * the receiving edit source uses. The second read is named by the first read's selected blocks, so
 * the first is read here and then the second is started from it.
 */
export function usePrefetchReceiptEdit(userId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (reference: string) => {
      const prefetch = async () => {
        const context = await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchReceivingFormContext(userId, [], reference, signal),
          queryKey: receivingFormKeys.read(userId, [], reference),
          staleTime: EDIT_READ_STALE_TIME_MS,
        });
        const selected = createFactoryFormContext(context).records.receiving.find(
          (item) => item.id === reference
        )?.operation?.selectedIds;
        if (selected === undefined) return;
        await queryClient.prefetchQuery({
          queryFn: ({ signal }) => fetchReceivingFormContext(userId, selected, null, signal),
          queryKey: receivingFormKeys.read(userId, selected, null),
          staleTime: EDIT_READ_STALE_TIME_MS,
        });
      };
      prefetch().catch(() => null);
    },
    [queryClient, userId]
  );
}
