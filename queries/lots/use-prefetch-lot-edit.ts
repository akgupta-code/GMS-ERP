"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchLotFormContext } from "@/fetchers/lot-form-context";
import { fetchLotImages } from "@/fetchers/lots";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { lotsKeys } from "@/queries/lots/keys";

/**
 * Starts the lot editor's two reads, the form context and the stored images, when a row's Actions
 * menu opens. The keys and fetches are the edit source's own, so the edit route finds both in cache.
 */
export function usePrefetchLotEdit(userId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (reference: string) => {
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchLotFormContext(userId, reference, signal),
        queryKey: lotsKeys.formContext(userId, reference),
        staleTime: EDIT_READ_STALE_TIME_MS,
      });
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchLotImages(userId, reference, signal),
        queryKey: lotsKeys.lotImages(userId, reference),
        staleTime: EDIT_READ_STALE_TIME_MS,
      });
    },
    [queryClient, userId]
  );
}
