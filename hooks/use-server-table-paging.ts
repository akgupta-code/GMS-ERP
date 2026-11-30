"use client";

import { type FormEvent, useCallback, useLayoutEffect, useRef } from "react";
import { DEFAULT_PAGE_SIZE, type PageSize, parsePageNumber } from "@/lib/factory/data";
import { useTableSettingsStore } from "@/lib/stores/table-settings-store";
import type { TableFilters } from "@/types/record-table";
import { getTablePageCount } from "@/utils/record-table";

interface ServerTablePagingOptions {
  filters: TableFilters;
  onFiltersChange: (filters: TableFilters) => void;
  /** The read's own page count, for a table whose server packs rows into groups of pages. */
  pageCount?: number;
  /** Records matching the filters, from the page read. */
  total: number;
  /** True while `total` is the current filters' settled total, not a kept page or a failed read. */
  totalReady: boolean;
}

/** The page, page size and pagination handlers of a table that reads one page at a time. */
export interface ServerTablePaging {
  changePageSize: (value: PageSize | null) => void;
  jumpToPage: (event: FormEvent<HTMLFormElement>) => void;
  nextPage: () => void;
  page: number;
  pageSize: PageSize;
  pages: number;
  previousPage: () => void;
  start: number;
}

/**
 * The paging arithmetic a server read shares with the record tables: the settled page count, the
 * current page clamped to it, the page-size preference and the handlers that write the next page
 * back through the caller's filters. It carries no facet or status state, so a table outside the
 * record sections (the master lists) can page the same way.
 */
export function useServerTablePaging({
  filters,
  onFiltersChange,
  pageCount,
  total,
  totalReady,
}: ServerTablePagingOptions): ServerTablePaging {
  const setPageSize = useTableSettingsStore((state) => state.setPageSize);
  const pageSize = filters.pageSize ?? DEFAULT_PAGE_SIZE;
  const pages = getTablePageCount(total, pageSize, pageCount);
  const previousPageSize = useRef(pageSize);
  const page = Math.min(filters.page, pages);
  const start = (page - 1) * pageSize;
  const changePageSize = useCallback(
    (value: PageSize | null) => {
      if (value !== null) {
        setPageSize(value);
        onFiltersChange({ ...filters, page: 1, pageSize: value });
      }
    },
    [filters, onFiltersChange, setPageSize]
  );
  const previousPage = useCallback(
    () => onFiltersChange({ ...filters, page: Math.max(1, page - 1) }),
    [filters, onFiltersChange, page]
  );
  const nextPage = useCallback(
    () => onFiltersChange({ ...filters, page: Math.min(pages, page + 1) }),
    [filters, onFiltersChange, page, pages]
  );
  const jumpToPage = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const value = parsePageNumber(new FormData(event.currentTarget).get("page"), pages);
      if (value !== null) {
        onFiltersChange({ ...filters, page: value });
      }
    },
    [filters, onFiltersChange, pages]
  );
  // A page past the settled total (a shared link opened at another page size, rows deleted since)
  // is corrected to the last page so the read and the URL follow instead of showing nothing. The
  // layout effect corrects before the empty page paints; a size change resets to page 1 instead.
  useLayoutEffect(() => {
    const sizeChanged = previousPageSize.current !== pageSize;
    previousPageSize.current = pageSize;
    if (sizeChanged || !totalReady || filters.page <= pages) return;
    onFiltersChange({ ...filters, page: pages });
  }, [filters, onFiltersChange, pageSize, pages, totalReady]);
  return {
    changePageSize,
    jumpToPage,
    nextPage,
    page,
    pageSize,
    pages,
    previousPage,
    start,
  };
}
