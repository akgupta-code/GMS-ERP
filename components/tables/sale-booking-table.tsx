"use client";

import { type MouseEvent, type ReactNode, useCallback, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { MetricValueSkeleton } from "@/components/shared/metric-value-skeleton";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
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
import { BOOKING_FINANCIAL_COLUMNS, SALE_BOOKING_COLUMNS } from "@/constants/sale-bookings";
import { useServerTableState } from "@/hooks/use-server-table-state";
import { useSessionTableSort } from "@/hooks/use-session-table-sort";
import { DEFAULT_PAGE_SIZE, type FactoryRecord, type RecordStatus } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, formatSaleAllowance, money } from "@/lib/factory/factory-operations";
import { formatTableRecordDate } from "@/lib/factory/record-sections";
import { saleBookingPreview } from "@/lib/factory/sale-booking-detail-view";
import type { AccessRole } from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import { useSaleBookingFilterOptions } from "@/queries/sale-bookings/use-sale-booking-filter-options";
import { useSaleBookingTable } from "@/queries/sale-bookings/use-sale-booking-table";
import { useSaleBookingTotals } from "@/queries/sale-bookings/use-sale-booking-totals";
import type { RecordTableInput, TableFilters } from "@/types/record-table";
import type {
  SaleBookingFilterOptions,
  SaleBookingTableParams,
  SaleBookingTableRow,
  SaleBookingTableSortKey,
  SaleBookingTotals,
} from "@/types/sale-bookings";
import { errorMessage } from "@/utils/error-message";
import { formatDisplayDate } from "@/utils/format-date";
import {
  getTableStatusItems,
  isNumericRecordTableColumn,
  isTableLoading,
} from "@/utils/record-table";
import { type TableSort, toggleTableSort } from "@/utils/table-sort";

const ACTIVE_BOOKING_STATUSES = ["Booked", "Partially dispatched", "Awaiting approval"] as const;
const SORT_IDS = ["date", "id", "material", "party", "status"] as const;

interface SaleBookingRecord extends FactoryRecord {
  /** The server-computed cells this row renders. */
  row: SaleBookingTableRow;
}

/**
 * The booking row the table actions, the phone list and the sheet read. Everything they act on
 * travels with the server row, so none of them walks the provider's booking list.
 */
function bookingRecord(row: SaleBookingTableRow): SaleBookingRecord {
  return {
    date: row.bookedOn,
    id: row.id,
    material: row.material,
    party: row.customerName,
    quantity: String(row.quantity),
    related: row.lots
      .map((lot) => `${formatFactoryCode(lot.code)}${lot.name ? ` · ${lot.name}` : ""}`)
      .join(", "),
    row,
    rowData: {
      capabilities: {
        canDelete: row.canDelete,
        canEdit: row.canEdit,
        pendingDispatch: row.pendingDispatch,
      },
      // The details sheet's first paint, from the row's own figures.
      detailPreview: saleBookingPreview(row),
      // The dispatch action's state, as the detail read computes it.
      dispatch: {
        canDispatch: row.canDispatch,
        label: row.dispatchLabel,
        visible: row.status !== "Cancelled" && row.status !== "Dispatched",
      },
      summary: {
        dispatched: String(row.dispatchedSlabs),
        kind: "booking",
        readiness: null,
        remaining: String(row.remainingSlabs),
        remainingArea: decimal(Number(row.remainingBilledSqft)),
      },
      // The delete writes the booking's uuid at the revision the row was read at.
      target: { id: row.bookingId, version: row.revision },
    },
    status: row.status as RecordStatus,
  };
}

/** The column cells `getBookingProgressSummary` shows, from the row's own figures. */
function bookingCells(record: SaleBookingRecord): Map<string, string> {
  const { row } = record;
  return new Map<string, string>([
    ["Lots", record.related || "—"],
    ["Total slabs", String(row.totalSlabs)],
    ["Dispatched slabs", String(row.dispatchedSlabs)],
    ["Remaining slabs", String(row.remainingSlabs)],
    ["Allowance", row.allowance === null ? "—" : formatSaleAllowance(Number(row.allowance))],
    ["Avg. selling price", row.priced ? money(Number(row.averageRate ?? 0), 2) : "Pending pricing"],
  ]);
}

function statusFacetValues(status: string): string[] {
  if (status === "all") {
    return [];
  }
  if (status === "active") {
    return [...ACTIVE_BOOKING_STATUSES];
  }
  return [status];
}

function sortDirection(sort: TableSort | null): "asc" | "desc" | null {
  if (sort === null) {
    return null;
  }
  return sort.direction === "ascending" ? "asc" : "desc";
}

function saleBookingParams(
  filters: TableFilters,
  q: string,
  sort: TableSort | null
): SaleBookingTableParams {
  return {
    dir: sortDirection(sort),
    facets: {
      colour: filters.facets?.colour ?? [],
      customer: filters.facets?.customer ?? [],
      pricing: filters.facets?.pricing ?? [],
      quarry: filters.facets?.quarry ?? [],
      status: statusFacetValues(filters.status),
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    sort: sort === null ? null : (sort.id as SaleBookingTableSortKey),
    to: filters.to || null,
  };
}

/** The facet values the filter sheet lists, from the server's unfiltered option set. */
function bookingFacetValues(options: SaleBookingFilterOptions | undefined) {
  return {
    colour: options?.colours ?? [],
    customer: options?.customers ?? [],
    pricing: options?.pricing ?? [],
    quarry: options?.quarries ?? [],
  };
}

/** The first read failure, in table-first order. */
function bookingErrorText(
  loading: boolean,
  tableError: unknown,
  optionsError: unknown
): string | null {
  if (loading) return null;
  if (tableError) return errorMessage(tableError, "Bookings could not be loaded.");
  if (optionsError) return errorMessage(optionsError, "Booking filters could not be loaded.");
  return null;
}

function receivablesText(totals: SaleBookingTotals | null): string {
  if (totals === null) return "";
  if (totals.activeBookings > 0 && totals.unpricedBookings === totals.activeBookings) {
    return "Pending pricing";
  }
  return money(Number(totals.receivables ?? 0), 2);
}

interface SaleBookingStatisticsProps {
  /** True while the totals behind the strip are still loading. */
  loading?: boolean;
  role: AccessRole;
  totals: SaleBookingTotals | null;
}

function SaleBookingStatisticValue({
  loading,
  value,
}: {
  loading: boolean;
  value: string;
}): ReactNode {
  if (loading) return <MetricValueSkeleton className="mt-0 h-6 w-16" />;
  return value;
}

function SaleBookingStatistics({ loading = false, role, totals }: SaleBookingStatisticsProps) {
  const pending = loading || totals === null;
  const rows: [string, string][] = [
    ["Active bookings", totals === null ? "" : decimal(totals.activeBookings, 0)],
    ["Total slabs", totals === null ? "" : decimal(totals.totalSlabs, 0)],
    ["Actual sq. ft.", totals === null ? "" : decimal(Number(totals.actualSqft))],
    ["Billed sq. ft.", totals === null ? "" : decimal(Number(totals.billedSqft))],
  ];
  if (role === "admin") {
    rows.push(
      ["Receivables · priced bookings", receivablesText(totals)],
      ["Unpriced bookings", totals === null ? "" : decimal(totals.unpricedBookings ?? 0, 0)]
    );
  }
  return (
    <dl
      aria-label="Active booking totals"
      className={cn(
        "grid shrink-0 grid-cols-2 gap-px border bg-border",
        role === "admin" ? "sm:grid-cols-3 xl:grid-cols-6" : "sm:grid-cols-4"
      )}
    >
      {rows.map(([label, value]) => (
        <div className="flex min-w-0 flex-col gap-1.5 bg-card px-4 py-3" key={label}>
          <dt className="text-muted-foreground text-xs">{label}</dt>
          <dd className="wrap-break-word font-medium text-lg tabular-nums">
            <SaleBookingStatisticValue loading={pending} value={value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface SaleBookingTableProps extends Omit<RecordTableInput, "section"> {
  onDelete?: (record: FactoryRecord) => void;
}

interface BookingBodyRowProps {
  columns: string[];
  onDelete?: (record: FactoryRecord) => void;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  record: SaleBookingRecord;
  role: AccessRole;
  selected: boolean;
}

function BookingBodyRow({
  columns,
  onDelete,
  onEdit,
  onSelect,
  record,
  role,
  selected,
}: BookingBodyRowProps) {
  const cells = bookingCells(record);
  return (
    <TableRow data-state={selected ? "selected" : undefined}>
      <TableCell
        className="sticky left-0 z-10 min-w-36 bg-card py-2.5 pl-4 shadow-[1px_0_0_var(--border)] transition-colors"
        data-pinned="left"
      >
        <Button
          className="justify-start p-0"
          data-record={record.id}
          onClick={onSelect}
          size="sm"
          variant="ghost"
        >
          <span className="font-semibold tabular-nums">{formatFactoryCode(record.id)}</span>
        </Button>
      </TableCell>
      <TableCell className="py-2.5">{record.material}</TableCell>
      <TableCell className="py-2.5">
        <span className="text-muted-foreground">{record.party}</span>
      </TableCell>
      {columns.map((label) => {
        const value = cells.get(label) ?? "—";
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
      <TableCell className="w-36 min-w-36 max-w-36 whitespace-nowrap py-2.5">
        <span className="text-muted-foreground tabular-nums" title={formatDisplayDate(record.date)}>
          {formatTableRecordDate("bookings", record)}
        </span>
      </TableCell>
      <TableCell className="py-2.5">
        <RecordStatusBadge section="bookings" status={record.status} />
      </TableCell>
      <TableCell
        className="sticky right-0 z-10 bg-card py-2.5 pr-4 shadow-[-1px_0_0_var(--border)] transition-colors"
        data-pinned="right"
      >
        <RecordRowActions
          onDelete={onDelete}
          onEdit={onEdit}
          onSelect={onSelect}
          record={record}
          role={role}
          section="bookings"
        />
      </TableCell>
    </TableRow>
  );
}

export function SaleBookingTable(props: SaleBookingTableProps) {
  const userId = useSessionUserId();
  const totalsQuery = useSaleBookingTotals(userId);
  const { role } = useRole();
  const input: RecordTableInput = { ...props, section: "bookings" };
  const config = RECORD_SECTION_CONFIG.bookings;
  const { filters, onFiltersChange } = props;
  const [sort, setSort] = useSessionTableSort("sale-booking-table", SORT_IDS);
  const optionsQuery = useSaleBookingFilterOptions(userId);
  const tableQuery = useSaleBookingTable(
    userId,
    saleBookingParams(filters, filters.search.trim(), sort)
  );
  const tableLoading = isTableLoading(tableQuery) || optionsQuery.isPending;
  const table = useServerTableState({
    config,
    facetValues: bookingFacetValues(optionsQuery.data),
    filters,
    isAdmin: role === "admin",
    onFiltersChange,
    section: "bookings",
    total: tableQuery.data?.total ?? 0,
    totalReady: !(tableLoading || tableQuery.error || optionsQuery.error),
  });
  const rows = tableQuery.data?.rows ?? [];
  const visible = useMemo(() => rows.map(bookingRecord), [rows]);
  const loading = tableQuery.isPending || optionsQuery.isPending;
  const operationColumns = SALE_BOOKING_COLUMNS.filter(
    (label) => role === "admin" || !BOOKING_FINANCIAL_COLUMNS.includes(label)
  );
  const columnCount = operationColumns.length + 6;
  const skeletonColumns = 6 + operationColumns.length;
  const statusItems = useMemo(() => getTableStatusItems("bookings"), []);

  const refetchTable = tableQuery.refetch;
  const refetchOptions = optionsQuery.refetch;
  const retry = useCallback(async () => {
    await Promise.all([refetchTable(), refetchOptions()]);
  }, [refetchTable, refetchOptions]);
  const handleSelect = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const record = visible.find((item) => item.id === event.currentTarget.dataset.record);
      if (record) {
        props.onSelect(record);
      }
    },
    [props.onSelect, visible]
  );
  const handleEdit = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const record = visible.find((item) => item.id === event.currentTarget.dataset.record);
      if (record) {
        props.onEdit(record);
      }
    },
    [props.onEdit, visible]
  );
  const handleSort = useCallback(
    (id: string) => {
      setSort((current) => toggleTableSort(current, id));
      onFiltersChange({ ...filters, page: 1 });
    },
    [filters, onFiltersChange, setSort]
  );

  const errorText = bookingErrorText(tableLoading, tableQuery.error, optionsQuery.error);
  const statistics = (
    <SaleBookingStatistics
      loading={totalsQuery.isPending}
      role={role}
      totals={totalsQuery.data ?? null}
    />
  );

  return (
    <section
      aria-labelledby="records-heading"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <RecordTableControls
        columnControlsTargetId="sale-booking-table-column-controls"
        input={{ ...input, listLoading: tableLoading }}
        summary={statistics}
        table={{ ...table, handleSelect, statusItems, visible }}
      />
      <div
        className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto"
        id="records"
      >
        <Table
          columnControlsTargetId="sale-booking-table-column-controls"
          customizableColumns
          tableId="sale-booking-table"
        >
          <TableCaption className="sr-only">{config.label} records</TableCaption>
          <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
            <TableRow>
              <SortableTableHead
                className="sticky left-0 z-30 w-36 min-w-36 bg-muted pl-4 shadow-[1px_0_0_var(--border)]"
                data-column-id={config.idLabel}
                data-column-label={config.idLabel}
                data-pinned="left"
                direction={sort?.id === "id" ? sort.direction : undefined}
                label={config.idLabel}
                onSort={handleSort}
                sortKey="id"
              />
              <SortableTableHead
                className="min-w-36"
                data-column-id="Colour"
                data-column-label="Colour"
                direction={sort?.id === "material" ? sort.direction : undefined}
                label="Colour"
                onSort={handleSort}
                sortKey="material"
              />
              <SortableTableHead
                className="min-w-40"
                data-column-id={config.partyLabel}
                data-column-label={config.partyLabel}
                direction={sort?.id === "party" ? sort.direction : undefined}
                label={config.partyLabel}
                onSort={handleSort}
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
              <SortableTableHead
                className="w-36 min-w-36 max-w-36 whitespace-nowrap"
                data-column-id={config.dateLabel}
                data-column-label={config.dateLabel}
                direction={sort?.id === "date" ? sort.direction : undefined}
                label={config.dateLabel}
                onSort={handleSort}
                sortKey="date"
              />
              <SortableTableHead
                className="w-28"
                data-column-id="Status"
                data-column-label="Status"
                direction={sort?.id === "status" ? sort.direction : undefined}
                label="Status"
                onSort={handleSort}
                sortKey="status"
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
            label="Loading sale bookings"
            loading={tableLoading}
            onRetry={retry}
            skeletonColumns={skeletonColumns}
          >
            <TableBody>
              {visible.map((record) => (
                <BookingBodyRow
                  columns={operationColumns}
                  key={record.id}
                  onDelete={props.onDelete}
                  onEdit={handleEdit}
                  onSelect={handleSelect}
                  record={record}
                  role={role}
                  selected={props.selectedId === record.id}
                />
              ))}
            </TableBody>
            {visible.length === 0 && (
              <TableBody>
                <TableRow>
                  <TableCell colSpan={columnCount}>
                    <RecordEmptyState
                      hasRecords={(tableQuery.data?.total ?? 0) > 0 || table.hasActiveFilters}
                      onClearFilters={table.clearFilters}
                      section="bookings"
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
            pageJumpKey={`bookings:${filters.search}:${table.status}`}
            pageSize={table.pageSize}
            pages={table.pages}
            recordCount={table.recordCount}
            start={table.start}
            visibleCount={visible.length}
          />
        ) : null}
      </div>
    </section>
  );
}
