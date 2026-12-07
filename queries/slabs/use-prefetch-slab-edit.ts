"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchSlabFormContext } from "@/fetchers/slabs";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { slabKeys } from "@/queries/slabs/keys";

/**
 * Starts the slab editor's read when a row's Actions menu opens. The key and fetch are the edit
 * source's own, so the edit route finds the read in cache.
 */
export function usePrefetchSlabEdit(userId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (reference: string) => {
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchSlabFormContext(userId, reference, signal),
        queryKey: slabKeys.formContext(userId, reference),
        staleTime: EDIT_READ_STALE_TIME_MS,
      });
    },
    [queryClient, userId]
  );
}
