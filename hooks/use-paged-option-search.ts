"use client";

import { type InfiniteData, keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { PagedOptions } from "@/types/paged-options";

/** One picker page holds this many options. */
export const PAGED_OPTION_PAGE_SIZE = 20;
/** Typing settles for this long before the search reaches the server. */
export const PAGED_OPTION_SEARCH_DELAY_MS = 300;

/** A picker read: the search it filters on, the page it wants and a signal for a stale read. */
export type PagedOptionFetcher<T> = (
  search: string,
  page: number,
  pageSize: number,
  signal: AbortSignal
) => Promise<PagedOptions<T>>;

interface UsePagedOptionSearchOptions<T> {
  /** Read only while the picker is open. */
  enabled?: boolean;
  fetcher: PagedOptionFetcher<T>;
  pageSize?: number;
  /** The picker's key for a search. The hook appends the page size, so every page of one
   * search shares an entry, and a new search never reuses the previous one's pages. */
  queryKey: (search: string) => readonly unknown[];
  /** How long a search settles before it reaches the server; a picker that searches on an explicit commit passes 0. */
  searchDelayMs?: number;
}

/**
 * Pages a picker's options as the user searches and scrolls: the debounced search selects the
 * entry, the first page loads when the picker opens, and a new search hides the previous search's
 * rows while its own first page is on the way (the list shows only the loading indicator, never
 * rows that do not match the search box).
 */
export function usePagedOptionSearch<T>({
  fetcher,
  pageSize = PAGED_OPTION_PAGE_SIZE,
  queryKey,
  enabled = true,
  searchDelayMs = PAGED_OPTION_SEARCH_DELAY_MS,
}: UsePagedOptionSearchOptions<T>) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, searchDelayMs);
  const query = useInfiniteQuery<
    PagedOptions<T>,
    Error,
    InfiniteData<PagedOptions<T>>,
    readonly unknown[],
    number
  >({
    enabled,
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.rows.length, 0);
      return loaded < lastPage.total ? pages.length + 1 : undefined;
    },
    initialPageParam: 1,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam, signal }) => fetcher(debouncedSearch, pageParam, pageSize, signal),
    queryKey: [...queryKey(debouncedSearch), pageSize],
  });
  const rows = useMemo(
    // `keepPreviousData` keeps the previous search's answer at hand while the new one loads; those
    // rows answer a different query, so they are withheld until the current search's page arrives.
    () => (query.isPlaceholderData ? [] : (query.data?.pages.flatMap((page) => page.rows) ?? [])),
    [query.data, query.isPlaceholderData]
  );
  return {
    error: query.error,
    fetchNextPage: query.fetchNextPage,
    hasNextPage: query.hasNextPage,
    isFetching: query.isFetching,
    isFetchingNextPage: query.isFetchingNextPage,
    /**
     * The search's first page has not arrived yet, so the list has nothing to show; `enabled` is
     * also false while the picker is closed, hence the guard.
     */
    isLoading: enabled && (query.isPending || query.isPlaceholderData),
    /** The current search's first page is not here yet; its rows are withheld. */
    isPlaceholderData: query.isPlaceholderData,
    refetch: query.refetch,
    rows,
    search,
    setSearch,
    /** How many rows the search matches; undefined until the first page arrives. */
    total: query.data?.pages.at(-1)?.total,
  };
}
