"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchDressingFormContext } from "@/fetchers/dressing";
import { dressingKeys } from "@/queries/dressing/keys";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";

/**
 * Starts the dressing editor's read when a row's Actions menu opens. The key and fetch are the edit
 * source's own, so the edit route finds the read in cache.
 */
export function usePrefetchDressingEdit(userId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (reference: string) => {
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchDressingFormContext(userId, reference, signal),
        queryKey: dressingKeys.formContext(userId, reference),
        staleTime: EDIT_READ_STALE_TIME_MS,
      });
    },
    [queryClient, userId]
  );
}
