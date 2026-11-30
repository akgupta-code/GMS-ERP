"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
  type SetStateAction,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRole } from "@/components/providers/role-provider";
import { INITIAL_TABLE_FILTERS } from "@/constants/record-table";
import type { PageSize } from "@/lib/factory/data";
import { useTableSettingsStore } from "@/lib/stores/table-settings-store";
import type { OperationalFilterSection } from "@/types/record-filters";
import type { TableFilters } from "@/types/record-table";
import { getRecordFacetKeys } from "@/utils/record-filters";
import { getTableStatusItems } from "@/utils/record-table";
import {
  applyTableFilterParams,
  getTableFilterParamSignature,
  parseTableFilterParams,
  type TableFilterParamOptions,
} from "@/utils/table-filter-params";

/** How long a typed search waits before it replaces the URL, so keystrokes stay off history. */
const SEARCH_URL_DELAY_MS = 300;

export interface RecordFilterOptions {
  /** Namespace for a page with more than one filtered table; every URL key is prefixed. */
  prefix?: string;
  /** The section whose facets and statuses the table may filter by. */
  section?: OperationalFilterSection;
}

function getFilterStatuses(section: OperationalFilterSection | undefined): string[] {
  if (!section || section === "scrap-history" || section === "scrap-stock") {
    return [INITIAL_TABLE_FILTERS.status];
  }
  return getTableStatusItems(section).map((item) => item.value);
}

/**
 * The table's applied filters, read from the URL on first paint and written back in place (never a
 * history entry) as they change, so a filtered view is shareable and survives a refresh.
 */
export function useRecordFilters(options: RecordFilterOptions = {}) {
  const pageSize = useTableSettingsStore((state) => state.pageSize);
  const hydrated = useTableSettingsStore((state) => state.hasHydrated);
  const { role } = useRole();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { section, prefix } = options;
  const paramOptions = useMemo<TableFilterParamOptions>(
    () => ({
      facets: section ? getRecordFacetKeys(section, role === "admin") : [],
      prefix,
      statuses: getFilterStatuses(section),
    }),
    [prefix, role, section]
  );
  const [localFilters, setLocalFilters] = useState<TableFilters>(() => ({
    ...INITIAL_TABLE_FILTERS,
    ...parseTableFilterParams(new URLSearchParams(searchParams.toString()), paramOptions),
  }));
  const filters: TableFilters & { pageSize: PageSize } = { ...localFilters, pageSize };
  const appliedQuery = searchParams.toString();
  const lastQuery = useRef(appliedQuery);
  const filtersRef = useRef(filters);
  // The size the current page belongs to: the stored size at mount, which hydration may replace.
  const appliedPageSize = useRef(useTableSettingsStore.getState().pageSize);
  const hydratedAtMount = useRef(useTableSettingsStore.getState().hasHydrated);
  const pendingWrite = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelPendingWrite = useCallback(() => {
    if (pendingWrite.current === null) return;
    clearTimeout(pendingWrite.current);
    pendingWrite.current = null;
  }, []);
  const writeParams = useCallback(
    (next: TableFilters) => {
      const params = applyTableFilterParams(
        new URLSearchParams(window.location.search),
        next,
        paramOptions
      );
      const query = params.toString();
      lastQuery.current = query;
      window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
    },
    [paramOptions, pathname]
  );
  // A URL the hook did not write is a Back/Forward or a hand-edited link: its filters win.
  useEffect(() => {
    if (appliedQuery === lastQuery.current) return;
    const parsed = parseTableFilterParams(new URLSearchParams(appliedQuery), paramOptions);
    const next: TableFilters = {
      ...INITIAL_TABLE_FILTERS,
      ...parsed,
      pageSize: useTableSettingsStore.getState().pageSize,
    };
    const currentSignature = getTableFilterParamSignature(filtersRef.current, paramOptions);
    if (getTableFilterParamSignature(next, paramOptions) === currentSignature) {
      lastQuery.current = appliedQuery;
      return;
    }
    // Another table's namespace write can land mid-typing; the pending search is newer and
    // merges into that URL when it fires.
    if (pendingWrite.current !== null) return;
    lastQuery.current = appliedQuery;
    setLocalFilters(next);
  }, [appliedQuery, paramOptions]);
  useEffect(() => {
    filtersRef.current = filters;
  });
  useEffect(() => cancelPendingWrite, [cancelPendingWrite]);
  const setFilters = useCallback(
    (update: SetStateAction<TableFilters>) => {
      const { current } = filtersRef;
      const normalized: TableFilters = {
        ...current,
        pageSize: useTableSettingsStore.getState().pageSize,
      };
      const next: TableFilters & { pageSize: PageSize } = {
        ...(typeof update === "function" ? update(normalized) : update),
        pageSize: useTableSettingsStore.getState().pageSize,
      };
      filtersRef.current = next;
      setLocalFilters(next);
      cancelPendingWrite();
      // Typing must not repaint the URL per keystroke; every other change replaces it at once.
      if (next.search !== current.search) {
        pendingWrite.current = setTimeout(() => {
          pendingWrite.current = null;
          writeParams(filtersRef.current);
        }, SEARCH_URL_DELAY_MS);
        return;
      }
      writeParams(next);
    },
    [cancelPendingWrite, writeParams]
  );
  // A stored size that changes under the table (another table's pager on the same page) restarts
  // paging before the new-size read; the size storage hydrates with at mount is the baseline, so a
  // link's page is kept.
  useLayoutEffect(() => {
    const hydrating = !hydratedAtMount.current && hydrated;
    hydratedAtMount.current = hydratedAtMount.current || hydrated;
    if (hydrating) {
      appliedPageSize.current = pageSize;
      return;
    }
    if (pageSize === appliedPageSize.current) return;
    appliedPageSize.current = pageSize;
    if (filtersRef.current.page === 1) return;
    setFilters((current) => ({ ...current, page: 1 }));
  }, [hydrated, pageSize, setFilters]);
  return [filters, setFilters] as const;
}
