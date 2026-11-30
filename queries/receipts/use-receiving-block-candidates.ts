"use client";

import { useMemo } from "react";
import { fetchReceivingBlockCandidates } from "@/fetchers/receiving-block-candidates";
import { type PagedOptionFetcher, usePagedOptionSearch } from "@/hooks/use-paged-option-search";
import { receivingFormKeys } from "@/queries/receipts/keys";
import type { ReceivingBlockCandidate } from "@/types/receipt";

/** The picker's key for one quarry and search; `usePagedOptionSearch` appends the page size. */
export function receivingBlockCandidateQueryKey(userId: string, quarry: string) {
  return (search: string) => receivingFormKeys.blockCandidate(userId, quarry, search);
}

/** One page of the chosen quarry's unreceived blocks. */
export function receivingBlockCandidateFetcher(
  userId: string,
  quarry: string
): PagedOptionFetcher<ReceivingBlockCandidate> {
  return (search, page, pageSize, signal) =>
    fetchReceivingBlockCandidates(userId, quarry, search, page, pageSize, signal);
}

/**
 * The receiving form's block list for the chosen quarry: the first page loads when the form
 * opens, and the list asks for the next page when it is scrolled to the end. A quarry change
 * reads the new quarry's first page.
 */
export function useReceivingBlockCandidates(userId: string, quarry: string) {
  const fetcher = useMemo(() => receivingBlockCandidateFetcher(userId, quarry), [userId, quarry]);
  const queryKey = useMemo(() => receivingBlockCandidateQueryKey(userId, quarry), [userId, quarry]);
  return usePagedOptionSearch<ReceivingBlockCandidate>({
    enabled: quarry !== "",
    fetcher,
    queryKey,
  });
}
