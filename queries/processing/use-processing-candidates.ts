"use client";

import { useMemo } from "react";
import { fetchProcessingCandidates } from "@/fetchers/processing-form";
import { type PagedOptionFetcher, usePagedOptionSearch } from "@/hooks/use-paged-option-search";
import { processingKeys } from "@/queries/processing/keys";
import type { ProcessingCandidate, ProcessingCandidateOption } from "@/types/processing";

/** The picker's key for one stage and search; `usePagedOptionSearch` appends the page size. */
export function processingCandidateQueryKey(userId: string, stage: string) {
  return (search: string) => processingKeys.candidate(userId, stage, search);
}

/** One page of the pieces waiting for `stage`. */
export function processingCandidateFetcher(
  userId: string,
  stage: string
): PagedOptionFetcher<ProcessingCandidate> {
  return (search, page, pageSize, signal) =>
    fetchProcessingCandidates(userId, stage, search, page, pageSize, signal);
}

/**
 * The processing piece picker's options for one stage: the first page loads when the form opens,
 * so the form can show the queue's first piece; the combobox shares this key and continues from
 * that page when it is scrolled to the end, and a stage change reads the new stage's first page.
 */
export function useProcessingCandidates(userId: string, stage: string) {
  const fetcher = useMemo(() => processingCandidateFetcher(userId, stage), [userId, stage]);
  const queryKey = useMemo(() => processingCandidateQueryKey(userId, stage), [userId, stage]);
  const options = usePagedOptionSearch<ProcessingCandidateOption>({ fetcher, queryKey });
  return { ...options, fetcher, queryKey };
}
