"use client";

import { useMemo } from "react";
import { fetchDressingCandidates } from "@/fetchers/dressing";
import { type PagedOptionFetcher, usePagedOptionSearch } from "@/hooks/use-paged-option-search";
import { dressingKeys } from "@/queries/dressing/keys";
import type { DressingCandidate } from "@/types/dressing";

/** The picker's key for one search; `usePagedOptionSearch` appends the page size. */
export function dressingCandidateQueryKey(userId: string) {
  return (search: string) => dressingKeys.candidates(userId, search);
}

/** One page of the dressing form's "Block / dressed piece" picker. */
export function dressingCandidateFetcher(userId: string): PagedOptionFetcher<DressingCandidate> {
  return (search, page, pageSize, signal) =>
    fetchDressingCandidates(userId, search, page, pageSize, signal);
}

/**
 * The dressing form's source picker: the first page loads when a create form opens, so the control
 * knows whether any record is eligible; the combobox shares this key and continues from that page
 * when it is scrolled to the end.
 */
export function useDressingCandidates(userId: string, enabled = true) {
  const fetcher = useMemo(() => dressingCandidateFetcher(userId), [userId]);
  const queryKey = useMemo(() => dressingCandidateQueryKey(userId), [userId]);
  const options = usePagedOptionSearch<DressingCandidate>({ enabled, fetcher, queryKey });
  return { ...options, fetcher, queryKey };
}
