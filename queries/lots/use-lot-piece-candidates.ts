"use client";

import { useMemo } from "react";
import { fetchLotPieceCandidates } from "@/fetchers/lot-form-context";
import { type PagedOptionFetcher, usePagedOptionSearch } from "@/hooks/use-paged-option-search";
import { lotsKeys } from "@/queries/lots/keys";
import type { LotPieceCandidate } from "@/types/lot-form-context";

/** The picker's key for one block preference and search; the hook appends the page size. */
export function lotPieceCandidateQueryKey(userId: string, block: string | null) {
  return (search: string) => lotsKeys.pieceCandidate(userId, block, search);
}

/** One page of the pieces with an eligible polished slab, in the form's option order. */
export function lotPieceCandidateFetcher(
  userId: string,
  block: string | null
): PagedOptionFetcher<LotPieceCandidate> {
  return (search, page, pageSize, signal) =>
    fetchLotPieceCandidates(userId, block, search, page, pageSize, signal);
}

/**
 * The lot form's piece picker: the first page loads when the form opens, so the form can show the
 * first piece; the combobox shares this key and continues from that page when it is scrolled to
 * the end. `block` puts the organise dialog's chosen block's pieces first; `enabled` keeps the
 * organise dialog from reading pieces before a destination is chosen.
 */
export function useLotPieceCandidates(userId: string, block: string | null = null, enabled = true) {
  const fetcher = useMemo(() => lotPieceCandidateFetcher(userId, block), [block, userId]);
  const queryKey = useMemo(() => lotPieceCandidateQueryKey(userId, block), [block, userId]);
  const options = usePagedOptionSearch<LotPieceCandidate>({ enabled, fetcher, queryKey });
  return { ...options, fetcher, queryKey };
}
