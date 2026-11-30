"use client";

import { useMemo } from "react";
import { fetchLotDestinationOptions } from "@/fetchers/lot-form-context";
import { type PagedOptionFetcher, usePagedOptionSearch } from "@/hooks/use-paged-option-search";
import { lotsKeys } from "@/queries/lots/keys";
import type { LotDestinationOption } from "@/types/lot-form-context";

/** The picker's key for one excluded lot and search; the hook appends the page size. */
export function lotDestinationQueryKey(userId: string, exclude: string | null) {
  return (search: string) => lotsKeys.destination(userId, exclude, search);
}

/** One page of the lots a slab may be added to or moved to, ordered `lot_number desc`. */
export function lotDestinationFetcher(
  userId: string,
  exclude: string | null
): PagedOptionFetcher<LotDestinationOption> {
  return (search, page, pageSize, signal) =>
    fetchLotDestinationOptions(userId, exclude, search, page, pageSize, signal);
}

/**
 * The lot destination picker: the first page loads as the picker opens, the search filters on the
 * server after its debounce, and the list continues from that page when it is scrolled to the end.
 * `exclude` is the lot a move leaves, which is never offered.
 */
export function useLotDestinationOptions(userId: string, exclude: string | null = null) {
  const fetcher = useMemo(() => lotDestinationFetcher(userId, exclude), [exclude, userId]);
  const queryKey = useMemo(() => lotDestinationQueryKey(userId, exclude), [exclude, userId]);
  const options = usePagedOptionSearch<LotDestinationOption>({ fetcher, queryKey });
  return { ...options, fetcher, queryKey };
}
