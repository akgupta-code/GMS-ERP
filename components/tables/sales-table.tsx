"use client";

import { type MouseEvent, useCallback, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { RecordRowActions } from "@/components/tables/shared/record-row-actions";
import { RecordTableBody } from "@/components/tables/shared/record-table-body";
import { RecordTableControls } from "@/components/tables/shared/record-table-controls";
import { SortableTableHead } from "@/components/tables/shared/sortable-table-head";
import { TablePagination } from "@/components/tables/shared/table-pagination";
import { Button } from "@/components/ui/button";
import { TableBody, TableCaption, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import { useServerTableState } from "@/hooks/use-server-table-state";
import { useSessionTableSort } from "@/hooks/use-session-table-sort";
import { DEFAULT_PAGE_SIZE, type FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, money } from "@/lib/factory/factory-operations";
import { salePreview } from "@/lib/factory/sale-detail-view";
import { type AccessRole, getSectionColumns } from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import { useSaleFilterOptions } from "@/queries/sales/use-sale-filter-options";
import { useSaleTable } from "@/queries/sales/use-sale-table";
import type { RecordRowData } from "@/types/record-rows";
import type {
  RecordTableControlsInput,
  RecordTableInput,
  TableFilters,
} from "@/types/record-table";
import type {
  SaleFilterOptions,
  SaleSortDirection,
  SaleSortKey,
  SaleTableParams,
  SaleTableRow,
} from "@/types/sales";
import { errorMessage } from "@/utils/error-message";
import { formatCompactDisplayDate, formatDisplayDate } from "@/utils/format-date";
import { isNumericRecordTableColumn, isTableLoading } from "@/utils/record-table";
import { type TableSort, toggleTableSort } from "@/utils/table-sort";

const SECTION = "sales";
const SORT_IDS = ["date", "id", "material", "party"] as const;

/** A sale is written only by dispatching its booking, so every row is read-only. */
function saleRowData(row: SaleTableRow): RecordRowData {
  return {
    capabilities: { canEdit: false },
    detailPreview: salePreview(row),
  };
}

/** The record the phone list renders, built from the server row. */
function mobileRecord(row: SaleTableRow): FactoryRecord {
  return {
    date: row.soldOn,
    id: row.id,
    material: row.material,
    operation: {
      id: row.id,
      lines: [],
      selectedIds: [],
      values: { booking: row.bookingCode, sold: row.soldOn },
    },
    party: row.party,
    quantity: String(row.itemCount),
    related: row.lotCodes.join(", "),
    rowData: saleRowData(row),
    status: "Sold",
  };
}

function saleSort(sort: TableSort | null): {
  dir: SaleSortDirection | null;
  key: SaleSortKey | null;
} {
  if (!sort) {
    return { dir: null, key: null };
  }
  const dir: SaleSortDirection = sort.direction === "ascending" ? "asc" : "desc";
  if (sort.id === "date" || sort.id === "id" || sort.id === "material" || sort.id === "party") {
    return { dir, key: sort.id };
  }
  return { dir: null, key: null };
}

function sortDirection(sort: TableSort | null, id: string) {
  return sort?.id === id ? sort.direction : undefined;
}

function saleParams(
  filters: TableFilters,
  q: string,
  sort: ReturnType<typeof saleSort>
): SaleTableParams {
  return {
    dir: sort.dir,
    facets: {
      booking: filters.facets?.booking ?? [],
      colour: filters.facets?.colour ?? [],
      customer: filters.facets?.customer ?? [],
      quarry: filters.facets?.quarry ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    sort: sort.key,
    to: filters.to || null,
  };
}

/** The facet values the filter sheet lists, from the server's unfiltered option set. */
function saleFacetValues(options: SaleFilterOptions | undefined) {
  return {
    colour: options?.colours ?? [],
    customer: options?.customers ?? [],
    quarry: options?.quarries ?? [],
  };
}

/** One sale's operation column, printed exactly as `getSectionSummary` printed it. */
function saleCell(label: string, row: SaleTableRow): string {
  switch (label) {
    case "Actual sq. ft.":
      return decimal(Number(row.actualSqft));
    case "Billed sq. ft.":
      return decimal(Number(row.billedSqft));
    case "Difference": {
      const difference = Number(row.difference);
      return `${difference >= 0 ? "+" : ""}${decimal(difference)}%`;
    }
    case "Sale price / sq. ft.":
      return row.price === null ? "Pending pricing" : money(Number(row.price));
    case "Sale total":
      return row.revenue === null ? "Pending pricing" : money(Number(row.revenue));
    case "Net earnings":
      return row.net === null ? "Pending pricing" : money(Number(row.net));
    default:
      return "—";
  }
}

/** The first read failure, in table-first order. */
function saleErrorText(
  loading: boolean,
  tableError: unknown,
  optionsError: unknown
): string | null {
  if (loading) return null;
  if (tableError) return errorMessage(tableError, "Sales could not be loaded.");
  if (optionsError) return errorMessage(optionsError, "Sales filters could not be loaded.");
  return null;
}

interface SalesTableProps extends Omit<RecordTableInput, "section"> {}

interface SaleBodyRowProps {
  actionRecord: FactoryRecord;
  columns: string[];
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  role: AccessRole;
  row: SaleTableRow;
  selected: boolean;
}

function SaleBodyRow({
  actionRecord,
  columns,
  onEdit,
  onSelect,
  role,
  row,
  selected,
}: SaleBodyRowProps) {
  return (
    <TableRow data-state={selected ? "selected" : undefined}>
      <TableCell
        className="sticky left-0 z-10 min-w-36 bg-card py-2.5 pl-4 shadow-[1px_0_0_var(--border)] transition-colors"
        data-pinned="left"
      >
        <Button
          className="justify-start p-0"
          data-record={row.id}
          onClick={onSelect}
          size="sm"
          variant="ghost"
        >
          <span className="font-semibold tabular-nums">{formatFactoryCode(row.id)}</span>
        </Button>
      </TableCell>
      <TableCell className="py-2.5">{row.material}</TableCell>
      <TableCell className="py-2.5">
        <span className="text-muted-foreground">{row.party}</span>
      </TableCell>
      {columns.map((label) => {
        const value = saleCell(label, row);
        return (
          <TableCell
            className={cn(
              "max-w-56 py-2.5 tabular-nums",
              isNumericRecordTableColumn(label) && "text-right"
            )}
            key={label}
          >
            <span className="block truncate" title={value}>
              {value}
            </span>
          </TableCell>
        );
      })}
      {columns.length === 0 && (
        <TableCell className="py-2.5 text-right tabular-nums">{row.itemCount}</TableCell>
      )}
      <TableCell className="w-36 min-w-36 max-w-36 whitespace-nowrap py-2.5">
        <span className="text-muted-foreground tabular-nums" title={formatDisplayDate(row.soldOn)}>
          {formatCompactDisplayDate(row.soldOn)}
        </span>
      </TableCell>
      <TableCell
        className="sticky right-0 z-10 bg-card py-2.5 pr-4 shadow-[-1px_0_0_var(--border)] transition-colors"
        data-pinned="right"
      >
        <RecordRowActions
          onEdit={onEdit}
          onSelect={onSelect}
          record={actionRecord}
          role={role}
          section={SECTION}
        />
      </TableCell>
    </TableRow>
  );
}

export function SalesTable(props: SalesTableProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const config = RECORD_SECTION_CONFIG.sales;
  const { filters } = props;
  const [sort, setSort] = useSessionTableSort("sales-table", SORT_IDS);
  const optionsQuery = useSaleFilterOptions(userId);
  const tableQuery = useSaleTable(
    userId,
    saleParams(filters, filters.search.trim(), saleSort(sort))
  );
  const tableLoading = isTableLoading(tableQuery) || optionsQuery.isPending;
  const table = useServerTableState({
    config,
    facetValues: saleFacetValues(optionsQuery.data),
    filters,
    isAdmin: role === "admin",
    onFiltersChange: props.onFiltersChange,
    section: SECTION,
    total: tableQuery.data?.total ?? 0,
    totalReady: !(tableLoading || tableQuery.error || optionsQuery.error),
  });
  const rows = tableQuery.data?.rows ?? [];
  const loading = tableQuery.isPending || optionsQuery.isPending;
  const pageRecords = useMemo(() => rows.map(mobileRecord), [rows]);
  const pageById = useMemo(
    () => new Map(pageRecords.map((record) => [record.id, record])),
    [pageRecords]
  );
  const operationColumns = getSectionColumns(role, SECTION);
  const columnCount = 5 + Math.max(operationColumns.length, 1);

  const refetchTable = tableQuery.refetch;
  const refetchOptions = optionsQuery.refetch;
  const retry = useCallback(async () => {
    await Promise.all([refetchTable(), refetchOptions()]);
  }, [refetchOptions, refetchTable]);
  const toggleSort = useCallback(
    (key: string) => {
      setSort((current) => toggleTableSort(current, key));
      props.onFiltersChange({ ...props.filters, page: 1 });
    },
    [props.filters, props.onFiltersChange, setSort]
  );
  const selectRow = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const id = event.currentTarget.dataset.record;
      const record = id ? pageById.get(id) : undefined;
      if (record) {
        props.onSelect(record);
      }
    },
    [props.onSelect, pageById]
  );
  const editRow = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const id = event.currentTarget.dataset.record;
      const record = id ? pageById.get(id) : undefined;
      if (record) {
        props.onEdit(record);
      }
    },
    [props.onEdit, pageById]
  );

  const errorText = saleErrorText(tableLoading, tableQuery.error, optionsQuery.error);
  const input: RecordTableControlsInput = {
    ...props,
    listLoading: tableLoading,
    loadError: errorText,
    section: SECTION,
  };

  return (
    <section
      aria-labelledby="records-heading"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <RecordTableControls
        columnControlsTargetId="sales-table-column-controls"
        input={input}
        table={{ ...table, handleSelect: selectRow, visible: pageRecords }}
      />
      <div
        className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto"
        id="records"
      >
        <Table
          columnControlsTargetId="sales-table-column-controls"
          customizableColumns
          tableId="sales-table"
        >
          <TableCaption className="sr-only">{config.label} records</TableCaption>
          <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
            <TableRow>
              <SortableTableHead
                className="sticky left-0 z-30 w-36 min-w-36 bg-muted pl-4 shadow-[1px_0_0_var(--border)]"
                data-column-id={config.idLabel}
                data-column-label={config.idLabel}
                data-pinned="left"
                direction={sortDirection(sort, "id")}
                label={config.idLabel}
                onSort={toggleSort}
                sortKey="id"
              />
              <SortableTableHead
                className="min-w-36"
                data-column-id="Colour"
                data-column-label="Colour"
                direction={sortDirection(sort, "material")}
                label="Colour"
                onSort={toggleSort}
                sortKey="material"
              />
              <SortableTableHead
                className="min-w-40"
                data-column-id={config.partyLabel}
                data-column-label={config.partyLabel}
                direction={sortDirection(sort, "party")}
                label={config.partyLabel}
                onSort={toggleSort}
                sortKey="party"
              />
              {operationColumns.map((label) => (
                <TableHead
                  className={cn("min-w-32", isNumericRecordTableColumn(label) && "text-right")}
                  key={label}
                >
                  <span className="font-semibold text-xs">{label}</span>
                </TableHead>
              ))}
              {operationColumns.length === 0 && (
                <TableHead className="w-24 text-right">
                  <span className="font-semibold text-xs">{config.quantityLabel}</span>
                </TableHead>
              )}
              <SortableTableHead
                className="w-36 min-w-36 max-w-36 whitespace-nowrap"
                data-column-id={config.dateLabel}
                data-column-label={config.dateLabel}
                direction={sortDirection(sort, "date")}
                label={config.dateLabel}
                onSort={toggleSort}
                sortKey="date"
              />
              <TableHead
                className="sticky right-0 z-30 w-16 min-w-16 bg-muted pr-4 shadow-[-1px_0_0_var(--border)]"
                data-pinned="right"
              >
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <RecordTableBody
            columnCount={columnCount}
            error={errorText}
            label="Loading sales"
            loading={tableLoading}
            onRetry={retry}
            skeletonColumns={columnCount}
          >
            <TableBody>
              {rows.map((row) => (
                <SaleBodyRow
                  actionRecord={pageById.get(row.id) ?? mobileRecord(row)}
                  columns={operationColumns}
                  key={row.id}
                  onEdit={editRow}
                  onSelect={selectRow}
                  role={role}
                  row={row}
                  selected={props.selectedId === row.id}
                />
              ))}
            </TableBody>
            {rows.length === 0 && (
              <TableBody>
                <TableRow>
                  <TableCell colSpan={columnCount}>
                    <RecordEmptyState
                      hasRecords={(tableQuery.data?.total ?? 0) > 0 || table.hasActiveFilters}
                      onClearFilters={table.clearFilters}
                      section={SECTION}
                    />
                  </TableCell>
                </TableRow>
              </TableBody>
            )}
          </RecordTableBody>
        </Table>
        {errorText === null ? (
          <TablePagination
            loading={loading}
            onJumpToPage={table.jumpToPage}
            onNextPage={table.nextPage}
            onPageSizeChange={table.changePageSize}
            onPreviousPage={table.previousPage}
            page={table.page}
            pageJumpKey={`sales:${filters.search}:all`}
            pageSize={table.pageSize}
            pages={table.pages}
            recordCount={table.recordCount}
            start={table.start}
            visibleCount={rows.length}
          />
        ) : null}
      </div>
    </section>
  );
}
