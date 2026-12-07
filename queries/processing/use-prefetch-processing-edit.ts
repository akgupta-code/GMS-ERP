"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchProcessingForm } from "@/fetchers/processing-form";
import { EDIT_READ_STALE_TIME_MS } from "@/queries/edit-read";
import { processingKeys } from "@/queries/processing/keys";

/**
 * Starts the processing editor's read when a row's Actions menu opens. The key and fetch are the
 * edit source's own, so the edit route finds the read in cache.
 */
export function usePrefetchProcessingEdit(userId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (reference: string) => {
      queryClient.prefetchQuery({
        queryFn: ({ signal }) => fetchProcessingForm(userId, reference, signal),
        queryKey: processingKeys.form(userId, reference),
        staleTime: EDIT_READ_STALE_TIME_MS,
      });
    },
    [queryClient, userId]
  );
}
