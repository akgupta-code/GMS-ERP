"use client";

import { type ReactNode, useCallback } from "react";
import { DataAreaError } from "@/components/shared/data-area-error";
import { RecordFiltersSheet } from "@/components/sheets/record-filters-sheet";
import { AppliedRecordFilters } from "@/components/tables/shared/applied-record-filters";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { MobileRecordSkeleton } from "@/components/tables/shared/mobile-record-skeleton";
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { SortableTableHead } from "@/components/tables/shared/sortable-table-head";
import { TableBodyError } from "@/components/tables/shared/table-body-error";
import { TableBodySkeleton } from "@/components/tables/shared/table-body-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import {
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHeader,
} from "@/components/ui/table";
import { useRecordFilters } from "@/hooks/use-record-filters";
import { useSessionTableSort } from "@/hooks/use-session-table-sort";
import { decimal } from "@/lib/factory/factory-operations";
import { useScrapFilterOptions } from "@/queries/scrap/use-scrap-filter-options";
import { useScrapStock } from "@/queries/scrap/use-scrap-stock";
import type { TableFilters } from "@/types/record-table";
import type {
  ScrapFilterOptions,
  ScrapSortDirection,
  ScrapStockGroup,
  ScrapStockParams,
} from "@/types/scrap";
import { errorMessage } from "@/utils/error-message";
import { pluralize } from "@/utils/pluralize";
import {
  getOperationalFilterCount,
  getRecordFacetDefinitionsFromValues,
  getRecordFacetKeys,
} from "@/utils/record-filters";
import { isTableLoading, resetTableFilters } from "@/utils/record-table";
import { type TableSort, toggleTableSort } from "@/utils/table-sort";

const SORT_IDS = ["quarry", "colour", "count", "area"] as const;

function stockSort(sort: TableSort | null): {
  dir: ScrapSortDirection | null;
  key: ScrapStockParams["sort"];
} {
  if (!sort) {
    return { dir: null, key: null };
  }
  const dir: ScrapSortDirection = sort.direction === "ascending" ? "asc" : "desc";
  if (sort.id === "quarry" || sort.id === "colour" || sort.id === "count" || sort.id === "area") {
    return { dir, key: sort.id };
  }
  return { dir: null, key: null };
}

function sortDirection(sort: TableSort | null, id: string) {
  return sort?.id === id ? sort.direction : undefined;
}

function stockParams(filters: TableFilters, sort: ReturnType<typeof stockSort>): ScrapStockParams {
  return {
    dir: sort.dir,
    facets: {
      colour: filters.facets?.colour ?? [],
      quarry: filters.facets?.quarry ?? [],
    },
    sort: sort.key,
  };
}

function stockDefinitions(options: ScrapFilterOptions | undefined, filters: TableFilters) {
  return getRecordFacetDefinitionsFromValues(
    "scrap-stock",
    {
      colour: options?.colours ?? [],
      quarry: options?.quarries ?? [],
    },
    false,
    filters
  );
}

function stockErrorBody(
  loading: boolean,
  error: unknown,
  onRetry: () => void | Promise<void>
): ReactNode {
  if (loading || !error) {
    return null;
  }
  return (
    <TableBodyError
      colSpan={4}
      message={errorMessage(error, "Scrap entries could not be loaded.")}
      onRetry={onRetry}
    />
  );
}

interface ScrapStockMobileListProps {
  activeFilterCount: number;
  /** The read failure to show in place of the groups; null while loading or when the read succeeded. */
  errorText: string | null;
  groups: ScrapStockGroup[];
  loading: boolean;
  onClearFilters: () => void;
  onRetry: () => void;
  totalArea: string;
  totalCount: number;
}

/** The phone list of scrap stock: one card per quarry and colour, with the totals above it. */
function ScrapStockMobileList({
  activeFilterCount,
  errorText,
  groups,
  loading,
  onClearFilters,
  onRetry,
  totalArea,
  totalCount,
}: ScrapStockMobileListProps) {
  if (loading) {
    return (
      <>
        <div className="erp-mobile-only erp-mobile-list-summary">
          <Skeleton aria-hidden="true" className="h-4 w-28" />
        </div>
        <MobileRecordSkeleton label="Loading scrap stock" />
      </>
    );
  }
  if (errorText !== null) {
    return (
      <div className="erp-mobile-only erp-mobile-records">
        <DataAreaError message={errorText} onRetry={onRetry} />
      </div>
    );
  }
  return (
    <>
      <div className="erp-mobile-only erp-mobile-list-summary">
        <span>Total</span>
        <span className="tabular-nums">
          {pluralize(totalCount, "slab")} · {decimal(Number(totalArea))} sq. ft.
        </span>
      </div>
      <div className="erp-mobile-only erp-mobile-records">
        {groups.length > 0 ? (
          <ul aria-label="Scrap stock by quarry and colour" className="erp-record-list">
            {groups.map((group) => (
              <li key={JSON.stringify([group.quarry, group.colour])}>
                <div className="erp-record-row">
                  <span className="erp-record-line">
                    <span className="erp-record-material">
                      {group.quarry} · {group.colour}
                    </span>
                  </span>
                  <span className="erp-record-line">
                    <span className="erp-record-quantity">{pluralize(group.count, "slab")}</span>
                    <span className="erp-record-quantity">
                      {decimal(Number(group.area))} sq. ft.
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <RecordEmptyState
            copy={{
              description: "Scrap recorded at any stage appears here.",
              filteredTitle: "No matching scrap stock.",
              title: "No scrapped slabs",
            }}
            hasRecords={activeFilterCount > 0}
            onClearFilters={onClearFilters}
          />
        )}
      </div>
    </>
  );
}

interface ScrapInventoryTableProps {
  /** The signed-in member the API read addresses. */
  userId: string;
}

export function ScrapInventoryTable({ userId }: ScrapInventoryTableProps) {
  const [filters, setFilters] = useRecordFilters({
    prefix: "stock.",
    section: "scrap-stock",
  });
  const [sort, setSort] = useSessionTableSort("scrap-inventory-table", SORT_IDS);
  const toggleSort = useCallback(
    (key: string) => setSort((current) => toggleTableSort(current, key)),
    [setSort]
  );
  const optionsQuery = useScrapFilterOptions(userId);
  const keys = getRecordFacetKeys("scrap-stock", false);
  const definitions = stockDefinitions(optionsQuery.data, filters);
  const activeFilterCount = getOperationalFilterCount(filters, keys);
  const stock = useScrapStock(userId, stockParams(filters, stockSort(sort)));
  const groups = stock.data?.groups ?? [];
  const totalCount = stock.data?.totals.count ?? 0;
  const totalArea = stock.data?.totals.area ?? "0";
  const loading = isTableLoading(stock) || optionsQuery.isPending;
  const refetchStock = stock.refetch;
  const refetchOptions = optionsQuery.refetch;
  const retry = useCallback(async () => {
    await Promise.all([refetchStock(), refetchOptions()]);
  }, [refetchOptions, refetchStock]);
  const readError = stock.error ?? optionsQuery.error;
  const errorBody = stockErrorBody(loading, readError, retry);
  const errorText =
    loading || !readError ? null : errorMessage(readError, "Scrap entries could not be loaded.");
  const clearFilters = useCallback(
    () => setFilters(resetTableFilters(filters)),
    [filters, setFilters]
  );
  const showRows = !loading && errorBody === null;
  const countCell: ReactNode = loading ? (
    <Skeleton aria-hidden="true" className="ml-auto h-4 w-8" />
  ) : (
    totalCount
  );
  const areaCell: ReactNode = loading ? (
    <Skeleton aria-hidden="true" className="ml-auto h-4 w-16" />
  ) : (
    decimal(Number(totalArea))
  );
  return (
    <section aria-labelledby="scrap-stock-heading" className="flex min-w-0 shrink-0 flex-col gap-3">
      <h2 className="font-heading font-semibold text-lg" id="scrap-stock-heading">
        Scrap stock by quarry and colour
      </h2>
      <div className="erp-record-controls flex flex-wrap items-center justify-end gap-2">
        <RecordFiltersSheet
          activeFilterCount={activeFilterCount}
          definitions={definitions}
          filters={filters}
          onApply={setFilters}
          title="Scrap stock"
        />
      </div>
      <AppliedRecordFilters definitions={definitions} filters={filters} onChange={setFilters} />
      <div className="erp-desktop-only overflow-hidden border bg-card">
        <Table tableId="scrap-inventory-table">
          <TableCaption className="sr-only">Scrap Inventory records</TableCaption>
          <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
            <TableRow>
              <SortableTableHead
                className="min-w-40 pl-4"
                data-column-id="Quarry"
                data-column-label="Quarry"
                direction={sortDirection(sort, "quarry")}
                label="Quarry"
                onSort={toggleSort}
                sortKey="quarry"
              />
              <SortableTableHead
                className="min-w-36"
                data-column-id="Colour"
                data-column-label="Colour"
                direction={sortDirection(sort, "colour")}
                label="Colour"
                onSort={toggleSort}
                sortKey="colour"
              />
              <SortableTableHead
                align="right"
                className="w-24"
                data-column-id="Slabs"
                data-column-label="Slabs"
                direction={sortDirection(sort, "count")}
                label="Slabs"
                onSort={toggleSort}
                sortKey="count"
              />
              <SortableTableHead
                align="right"
                className="min-w-32 pr-4"
                data-column-id="Cumulative sq. ft."
                data-column-label="Cumulative sq. ft."
                direction={sortDirection(sort, "area")}
                label="Cumulative sq. ft."
                onSort={toggleSort}
                sortKey="area"
              />
            </TableRow>
          </TableHeader>
          {loading ? <TableBodySkeleton columns={4} label="Loading scrap stock" /> : null}
          {errorBody}
          {showRows ? (
            <TableBody>
              {groups.map((group) => (
                <TableRow key={JSON.stringify([group.quarry, group.colour])}>
                  <TableCell className="pl-4">{group.quarry}</TableCell>
                  <TableCell>{group.colour}</TableCell>
                  <TableCell className="text-right tabular-nums">{group.count}</TableCell>
                  <TableCell className="pr-4 text-right tabular-nums">
                    {decimal(Number(group.area))}
                  </TableCell>
                </TableRow>
              ))}
              {groups.length === 0 && (
                <TableRow>
                  <TableCell className="py-10 text-center text-muted-foreground" colSpan={4}>
                    {activeFilterCount > 0
                      ? "No matching scrap stock."
                      : "No scrapped slabs. Scrap recorded at any stage appears here."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          ) : null}
          {errorBody === null ? (
            <TableFooter>
              <TableRow>
                <TableCell className="pl-4">Total</TableCell>
                <TableCell />
                <TableCell className="text-right tabular-nums">{countCell}</TableCell>
                <TableCell className="pr-4 text-right tabular-nums">{areaCell}</TableCell>
              </TableRow>
            </TableFooter>
          ) : null}
        </Table>
      </div>
      <ScrapStockMobileList
        activeFilterCount={activeFilterCount}
        errorText={errorText}
        groups={groups}
        loading={loading}
        onClearFilters={clearFilters}
        onRetry={retry}
        totalArea={totalArea}
        totalCount={totalCount}
      />
    </section>
  );
}
