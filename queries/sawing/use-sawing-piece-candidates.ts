"use client";

import { useMemo } from "react";
import { fetchSawingPieceCandidates } from "@/fetchers/sawing";
import { type PagedOptionFetcher, usePagedOptionSearch } from "@/hooks/use-paged-option-search";
import { sawingKeys } from "@/queries/sawing/keys";
import type { SawingPieceCandidate } from "@/types/sawing";

/** The picker's key for one search; `usePagedOptionSearch` appends the page size. */
export function sawingPieceCandidateQueryKey(userId: string) {
  return (search: string) => sawingKeys.candidates(userId, search);
}

/** One page of the sawing form's "Dressed piece code" picker. */
export function sawingPieceCandidateFetcher(
  userId: string
): PagedOptionFetcher<SawingPieceCandidate> {
  return (search, page, pageSize, signal) =>
    fetchSawingPieceCandidates(userId, search, page, pageSize, signal);
}

/**
 * The sawing form's piece picker: the first page loads when a create form opens, so the control
 * knows whether any record is eligible; the combobox shares this key and continues from that page
 * when it is scrolled to the end.
 */
export function useSawingPieceCandidates(userId: string, enabled = true) {
  const fetcher = useMemo(() => sawingPieceCandidateFetcher(userId), [userId]);
  const queryKey = useMemo(() => sawingPieceCandidateQueryKey(userId), [userId]);
  const options = usePagedOptionSearch<SawingPieceCandidate>({ enabled, fetcher, queryKey });
  return { ...options, fetcher, queryKey };
}
