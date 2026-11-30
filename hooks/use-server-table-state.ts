"use client";

import { type FormEvent, useCallback } from "react";
import { useServerTablePaging } from "@/hooks/use-server-table-paging";
import type { PageSize } from "@/lib/factory/data";
import type { OperationalFilterSection, RecordFacetKey } from "@/types/record-filters";
import type {
  RecordTableControlsConfig,
  RecordTableControlsState,
  TableFilters,
} from "@/types/record-table";
import {
  getOperationalFilterCount,
  getRecordFacetDefinitionsFromValues,
  getRecordFacetKeys,
} from "@/utils/record-filters";
import { resetTableFilters } from "@/utils/record-table";

interface ServerTableStateOptions {
  /** The controls' labels: a record section config, or the labels of a table outside the sections. */
  config: RecordTableControlsConfig;
  /** The filter options the server returned, in the section's facet keys. */
  facetValues: Partial<Record<RecordFacetKey, readonly string[]>>;
  filters: TableFilters;
  /** Server-delivered options already mask admin-only facets; this reads the keys the reader may filter by. */
  isAdmin?: boolean;
  onFiltersChange: (filters: TableFilters) => void;
  /** The read's own page count, for a table whose server packs rows into groups of pages. */
  pageCount?: number;
  section: OperationalFilterSection;
  /** Records matching the filters, from the page read. */
  total: number;
  /** True while `total` is the current filters' settled total, not a kept page or a failed read. */
  totalReady: boolean;
}

/**
 * The controls of a table that reads one page at a time: search, facet definitions, applied
 * filter count, page, page size and the pagination handlers, all over the caller's filters.
 * Everything except `visible` and `handleSelect`, which belong to the table's own rows.
 */
export interface ServerTableState
  extends Omit<RecordTableControlsState, "handleSelect" | "visible"> {
  changePageSize: (value: PageSize | null) => void;
  jumpToPage: (event: FormEvent<HTMLFormElement>) => void;
  pageSize: PageSize;
}

export function useServerTableState({
  config,
  facetValues,
  filters,
  isAdmin = false,
  onFiltersChange,
  pageCount,
  section,
  total,
  totalReady,
}: ServerTableStateOptions): ServerTableState {
  const { changePageSize, jumpToPage, nextPage, page, pages, pageSize, previousPage, start } =
    useServerTablePaging({ filters, onFiltersChange, pageCount, total, totalReady });
  const status = (config.statuses?.length ?? 0) > 0 ? filters.status : "all";
  const keys = getRecordFacetKeys(section, isAdmin);
  const facetDefinitions = getRecordFacetDefinitionsFromValues(
    section,
    facetValues,
    isAdmin,
    filters
  );
  const activeFilterCount = getOperationalFilterCount(filters, keys) + Number(status !== "all");
  const statusItems = [
    { label: "All statuses", value: "all" },
    ...(config.statuses ?? []).map((value) => ({ label: value, value })),
  ];
  const changeFilters = useCallback(
    (next: TableFilters) => {
      onFiltersChange(next);
    },
    [onFiltersChange]
  );
  const clearFilters = useCallback(
    () => onFiltersChange(resetTableFilters(filters)),
    [filters, onFiltersChange]
  );
  const handleSearch = useCallback(
    (value: string) => {
      onFiltersChange({ ...filters, page: 1, search: value });
    },
    [filters, onFiltersChange]
  );
  const handleStatus = useCallback(
    (value: string | null) => {
      onFiltersChange({ ...filters, page: 1, status: value ?? "all" });
    },
    [filters, onFiltersChange]
  );
  return {
    activeFilterCount,
    changeFilters,
    changePageSize,
    clearFilters,
    config,
    facetDefinitions,
    filters,
    handleSearch,
    handleStatus,
    hasActiveFilters: activeFilterCount > 0 || Boolean(filters.search),
    jumpToPage,
    nextPage,
    page,
    pageSize,
    pages,
    previousPage,
    recordCount: total,
    start,
    status,
    statusItems,
  };
}
