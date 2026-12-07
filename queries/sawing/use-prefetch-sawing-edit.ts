"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchSawingFormContext } from "@/fetchers/sawing";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { sawingKeys } from "@/queries/sawing/keys";

/**
 * Starts the sawing editor's read when a row's Actions menu opens. The key and fetch are the edit
 * source's own, so the edit route finds the read in cache.
 */
export function usePrefetchSawingEdit(userId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (reference: string) => {
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchSawingFormContext(userId, reference, signal),
        queryKey: sawingKeys.formContext(userId, reference),
        staleTime: EDIT_READ_STALE_TIME_MS,
      });
    },
    [queryClient, userId]
  );
}
