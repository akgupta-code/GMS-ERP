"use client";

import { type MouseEvent, useCallback, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { RecordRowActions } from "@/components/tables/shared/record-row-actions";
import { RecordTableBody } from "@/components/tables/shared/record-table-body";
import { RecordTableControls } from "@/components/tables/shared/record-table-controls";
import { TablePagination } from "@/components/tables/shared/table-pagination";
import { Button } from "@/components/ui/button";
import { TableBody, TableCaption, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import {
  RECORD_TABLE_COLUMN_LABELS,
  RECORD_TABLE_DEFAULT_HIDDEN,
} from "@/constants/record-presentation";
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import { useServerTableState } from "@/hooks/use-server-table-state";
import { DEFAULT_PAGE_SIZE, type FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, formatQuotedPrice, money } from "@/lib/factory/factory-operations";
import { lotPreview } from "@/lib/factory/lot-detail-view";
import { type AccessRole, canEditSection, getSectionColumns } from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import { useLotFilterOptions } from "@/queries/lots/use-lot-filter-options";
import { useLotTable } from "@/queries/lots/use-lot-table";
import type { LotFilterOptions, LotTableGroup, LotTableParams, LotTableRow } from "@/types/lots";
import type { RecordTableInput, TableFilters } from "@/types/record-table";
import { errorMessage } from "@/utils/error-message";
import { formatCompactDisplayDateTime, formatDisplayDateTime } from "@/utils/format-date";
import { isNumericRecordTableColumn, isTableLoading } from "@/utils/record-table";

const SECTION = "lots";

interface InventoryTableProps extends Omit<RecordTableInput, "section"> {
  onDelete?: (record: FactoryRecord) => void;
}

interface InventorySummaryValueProps {
  label: string;
  summary: Map<string, string>;
}

function InventorySummaryValue({ label, summary }: InventorySummaryValueProps) {
  const value = summary.get(label) ?? "—";
  if (label === "Production cost") {
    return (
      <div className="flex flex-col gap-1">
        <span className="font-medium">{value}</span>
        <span className="text-muted-foreground text-xs">
          {summary.get("Avg. cost / sq. ft.") ?? "—"} / sq. ft.
        </span>
      </div>
    );
  }
  return (
    <span className="block truncate" title={value}>
      {value}
    </span>
  );
}

interface InventorySourceValuesProps {
  field: "blockCode" | "colour" | "dimensions" | "available" | "reserved" | "sold" | "total";
  groups: LotTableGroup[];
}

function InventorySourceValues({ field, groups }: InventorySourceValuesProps) {
  if (groups.length === 0) return <span className="text-muted-foreground">—</span>;
  const numeric =
    field === "available" || field === "reserved" || field === "sold" || field === "total";
  return (
    <div className="flex flex-col gap-1">
      {groups.map((group) => (
        <div
          className={cn(
            "flex h-10 shrink-0 flex-col justify-center gap-1",
            numeric && "items-end tabular-nums",
            group.sold === group.total && "text-muted-foreground"
          )}
          key={`${group.blockCode}|${group.colour}|${group.quarry}|${group.dimensions}`}
        >
          <span
            className={cn(
              "block truncate",
              field === "available" && group.available > 0 && "font-semibold"
            )}
            title={
              field === "blockCode" ? formatFactoryCode(group.blockCode) : String(group[field])
            }
          >
            {field === "blockCode" ? formatFactoryCode(group.blockCode) : group[field]}
          </span>
          {field === "colour" ? (
            <span className="block truncate text-muted-foreground text-xs" title={group.quarry}>
              {group.quarry}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** The record the row, its menu and the phone list act on, built from the server row itself. */
function mobileRecord(row: LotTableRow, role: AccessRole): FactoryRecord {
  return {
    date: row.stockedAt.slice(0, 10),
    id: row.id,
    material: row.material,
    notes: row.notes,
    operation: {
      id: row.id,
      lines: [],
      selectedIds: row.slabCodes,
      values: {
        lotName: row.name,
        ...(row.quotedPrice === null ? {} : { quotedPrice: row.quotedPrice }),
        stocked: row.stockedAt,
      },
    },
    party: "",
    quantity: String(row.slabCodes.length),
    related: row.slabCodes.join(", "),
    // The row's own flags and summary, so the actions and phone list never read the record set.
    rowData: {
      capabilities: {
        canDelete: row.canDelete,
        canEdit: true,
        canMoveSlabs: canEditSection(role, "lots"),
        canStartMeasurement: row.status === "Available",
      },
      // The sheet's first paint, built from this row; it never enters the query cache.
      detailPreview: lotPreview(row),
      summary: {
        area: decimal(Number(row.cumulativeArea)),
        available: String(row.availableSlabs),
        kind: "lot",
        quotedPrice: formatQuotedPrice(row.quotedPrice ?? undefined),
        reserved: String(row.reservedSlabs),
        total: String(row.totalSlabs),
      },
      target: { id: row.lotId, version: row.version },
    },
    status: row.status,
  };
}

/** `getSectionSummary`'s lot labels, computed from the server row's cells. */
function lotSummary(row: LotTableRow): Map<string, string> {
  const summary = new Map<string, string>();
  summary.set("Cumulative sq. ft.", decimal(Number(row.cumulativeArea)));
  summary.set("Quoted price / sq. ft.", formatQuotedPrice(row.quotedPrice ?? undefined));
  if (row.productionCost !== null) {
    summary.set("Production cost", money(Number(row.productionCost), 2));
  }
  if (row.averageCost !== null) {
    summary.set("Avg. cost / sq. ft.", money(Number(row.averageCost), 2));
  }
  return summary;
}

function lotParams(filters: TableFilters, q: string): LotTableParams {
  return {
    facets: {
      available: filters.facets?.available ?? [],
      colour: filters.facets?.colour ?? [],
      quarry: filters.facets?.quarry ?? [],
      quotedPrice: filters.facets?.quotedPrice ?? [],
      status: filters.status === "all" ? [] : [filters.status],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    ranges: {
      heightMax: filters.heightMax || null,
      heightMin: filters.heightMin || null,
      lengthMax: filters.lengthMax || null,
      lengthMin: filters.lengthMin || null,
    },
    to: filters.to || null,
  };
}

/** The facet values the filter sheet lists, from the server's unfiltered option set. */
function lotFacetValues(options: LotFilterOptions | undefined) {
  return {
    available: options?.available ?? [],
    colour: options?.colours ?? [],
    quarry: options?.quarries ?? [],
    quotedPrice: options?.quotedPrices ?? [],
  };
}

/** The read's own failure, so the row explains what actually failed. */
function readFailure(loading: boolean, tableError: unknown, optionsError: unknown): string | null {
  if (loading) return null;
  if (tableError) return errorMessage(tableError, "Lots could not be loaded.");
  if (optionsError) return errorMessage(optionsError, "Lot filters could not be loaded.");
  return null;
}

/** `isLotFullyReserved`, from the server's summary counts instead of the operation fields. */
function canStartMeasurement(row: LotTableRow): boolean {
  return row.status === "Available" && !(row.availableSlabs === 0 && row.reservedSlabs > 0);
}

interface InventoryRowProps {
  actionRecord: FactoryRecord;
  canStart: boolean;
  columns: string[];
  onDelete?: (record: FactoryRecord) => void;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  onStartMeasurement?: (record: FactoryRecord) => void;
  role: AccessRole;
  row: LotTableRow;
  selected: boolean;
  showStatus: boolean;
}

function InventoryRow({
  actionRecord,
  canStart,
  columns,
  onDelete,
  onEdit,
  onSelect,
  onStartMeasurement,
  role,
  row,
  selected,
  showStatus,
}: InventoryRowProps) {
  const summary = lotSummary(row);
  const lotName = row.name.trim();
  return (
    <TableRow data-state={selected ? "selected" : undefined}>
      <TableCell
        className="sticky left-0 z-10 w-44 min-w-44 bg-card py-2.5 pl-4 shadow-[1px_0_0_var(--border)] transition-colors"
        data-pinned="left"
      >
        <Button
          className="h-auto w-full max-w-56 flex-col items-start justify-start gap-1 px-0 py-1"
          data-record={row.id}
          onClick={onSelect}
          size="sm"
          variant="ghost"
        >
          <span className="font-semibold tabular-nums">{formatFactoryCode(row.id)}</span>
          {lotName ? (
            <span
              className="block w-full truncate text-left text-muted-foreground text-xs"
              title={lotName}
            >
              {lotName}
            </span>
          ) : null}
        </Button>
      </TableCell>
      <TableCell className="py-2.5">
        <InventorySourceValues field="blockCode" groups={row.groups} />
      </TableCell>
      <TableCell className="max-w-56 py-2.5">
        <InventorySourceValues field="colour" groups={row.groups} />
      </TableCell>
      <TableCell className="py-2.5 tabular-nums">
        <InventorySourceValues field="dimensions" groups={row.groups} />
      </TableCell>
      <TableCell className="py-2.5 text-right">
        <InventorySourceValues field="available" groups={row.groups} />
      </TableCell>
      <TableCell className="py-2.5 text-right">
        <InventorySourceValues field="reserved" groups={row.groups} />
      </TableCell>
      <TableCell className="py-2.5 text-right">
        <InventorySourceValues field="sold" groups={row.groups} />
      </TableCell>
      <TableCell className="py-2.5 text-right">
        <InventorySourceValues field="total" groups={row.groups} />
      </TableCell>
      {columns.map((label) => (
        <TableCell
          className={cn(
            "max-w-56 py-2.5 tabular-nums",
            isNumericRecordTableColumn(label) && "text-right"
          )}
          key={label}
        >
          <InventorySummaryValue label={label} summary={summary} />
        </TableCell>
      ))}
      <TableCell className="w-36 min-w-36 max-w-36 whitespace-nowrap py-2.5">
        <span
          className="text-muted-foreground tabular-nums"
          title={formatDisplayDateTime(row.stockedAt)}
        >
          {formatCompactDisplayDateTime(row.stockedAt)}
        </span>
      </TableCell>
      {showStatus ? (
        <TableCell className="py-2.5">
          <RecordStatusBadge section="lots" status={row.status} />
        </TableCell>
      ) : null}
      <TableCell className="py-2.5 pr-4">
        <RecordRowActions
          onDelete={onDelete}
          onEdit={onEdit}
          onSelect={onSelect}
          onStartMeasurement={canStart ? onStartMeasurement : undefined}
          record={actionRecord}
          role={role}
          section="lots"
        />
      </TableCell>
    </TableRow>
  );
}

export function InventoryTable(props: InventoryTableProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const input: RecordTableInput = { ...props, section: SECTION };
  const config = RECORD_SECTION_CONFIG.lots;
  const { filters } = props;
  const optionsQuery = useLotFilterOptions(userId);
  const tableQuery = useLotTable(userId, lotParams(filters, filters.search.trim()));
  const tableLoading = isTableLoading(tableQuery) || optionsQuery.isPending;
  const table = useServerTableState({
    config,
    facetValues: lotFacetValues(optionsQuery.data),
    filters,
    isAdmin: role === "admin",
    onFiltersChange: props.onFiltersChange,
    section: SECTION,
    total: tableQuery.data?.total ?? 0,
    totalReady: !(tableLoading || tableQuery.error || optionsQuery.error),
  });
  const rows = tableQuery.data?.rows ?? [];
  const loading = tableQuery.isPending || optionsQuery.isPending;
  // Every row is the record its own actions, sheet and phone list read, so the table never maps
  // the provider's record set.
  const pageRecords = useMemo(() => rows.map((row) => mobileRecord(row, role)), [rows, role]);
  const recordById = useMemo(
    () => new Map(pageRecords.map((record) => [record.id, record])),
    [pageRecords]
  );
  const operationColumns = getSectionColumns(role, SECTION);
  const inventoryColumns = operationColumns.filter(
    (label) =>
      label !== "Lot Name" &&
      label !== "Source quarry" &&
      label !== "Available slabs" &&
      label !== "Total slabs" &&
      label !== "Reserved slabs"
  );
  const columnCount = inventoryColumns.length + 10 + Number(config.statuses.length > 0);
  const skeletonColumns = columnCount;

  const refetchTable = tableQuery.refetch;
  const refetchOptions = optionsQuery.refetch;
  const retry = useCallback(async () => {
    await Promise.all([refetchTable(), refetchOptions()]);
  }, [refetchOptions, refetchTable]);
  const handleSelect = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const id = event.currentTarget.dataset.record;
      const record = id ? recordById.get(id) : undefined;
      if (record) props.onSelect(record);
    },
    [props.onSelect, recordById]
  );
  const handleEdit = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const id = event.currentTarget.dataset.record;
      const record = id ? recordById.get(id) : undefined;
      if (record) props.onEdit(record);
    },
    [props.onEdit, recordById]
  );

  const failure = readFailure(tableLoading, tableQuery.error, optionsQuery.error);

  return (
    <section
      aria-labelledby="records-heading"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <RecordTableControls
        columnControlsTargetId="inventory-table-column-controls"
        input={{ ...input, listLoading: tableLoading, loadError: failure }}
        table={{ ...table, handleSelect, visible: pageRecords }}
      />
      <div
        className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto"
        id="records"
      >
        <Table
          columnControlsTargetId="inventory-table-column-controls"
          customizableColumns
          defaultHiddenColumns={RECORD_TABLE_DEFAULT_HIDDEN.inventory}
          tableId="inventory-source-stock-table"
        >
          <TableCaption className="sr-only">{config.label} records</TableCaption>
          <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
            <TableRow>
              <TableHead
                className="sticky left-0 z-30 w-44 min-w-44 bg-muted pl-4 shadow-[1px_0_0_var(--border)]"
                data-column-id={config.idLabel}
                data-pinned="left"
              >
                <span className="font-semibold text-xs">Lot</span>
              </TableHead>
              <TableHead className="min-w-32" data-column-id="Source block">
                <span className="font-semibold text-xs">Source block</span>
              </TableHead>
              <TableHead className="min-w-36">
                <span className="font-semibold text-xs">Colour / quarry</span>
              </TableHead>
              <TableHead className="min-w-44" data-column-id="Source dimensions">
                <span className="font-semibold text-xs">Slabs by L × H (in)</span>
              </TableHead>
              <TableHead className="min-w-20 text-right" data-column-id="Available slabs">
                <span className="font-semibold text-xs">Available</span>
              </TableHead>
              <TableHead className="min-w-20 text-right" data-column-id="Source reserved slabs">
                <span className="font-semibold text-xs">Reserved</span>
              </TableHead>
              <TableHead className="min-w-20 text-right" data-column-id="Sold slabs">
                <span className="font-semibold text-xs">Sold</span>
              </TableHead>
              <TableHead className="min-w-20 text-right" data-column-id="Total slabs">
                <span className="font-semibold text-xs">Total slabs</span>
              </TableHead>
              {inventoryColumns.map((label) => (
                <TableHead
                  className={cn("min-w-32", isNumericRecordTableColumn(label) && "text-right")}
                  data-column-id={label}
                  key={label}
                >
                  <span className="font-semibold text-xs">
                    {RECORD_TABLE_COLUMN_LABELS[label] ?? label}
                  </span>
                </TableHead>
              ))}
              <TableHead className="w-36 min-w-36 max-w-36 whitespace-nowrap">
                <span className="font-semibold text-xs">{config.dateLabel}</span>
              </TableHead>
              {config.statuses.length > 0 && (
                <TableHead className="w-28">
                  <span className="font-semibold text-xs">Status</span>
                </TableHead>
              )}
              <TableHead className="w-12 pr-4">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <RecordTableBody
            columnCount={columnCount}
            error={failure}
            label="Loading inventory lots"
            loading={tableLoading}
            onRetry={retry}
            skeletonColumns={skeletonColumns}
          >
            <TableBody>
              {rows.map((row) => (
                <InventoryRow
                  actionRecord={recordById.get(row.id) ?? mobileRecord(row, role)}
                  canStart={canStartMeasurement(row)}
                  columns={inventoryColumns}
                  key={row.id}
                  onDelete={props.onDelete}
                  onEdit={handleEdit}
                  onSelect={handleSelect}
                  onStartMeasurement={props.onStartMeasurement}
                  role={role}
                  row={row}
                  selected={props.selectedId === row.id}
                  showStatus={config.statuses.length > 0}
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
        {failure === null ? (
          <TablePagination
            loading={loading}
            onJumpToPage={table.jumpToPage}
            onNextPage={table.nextPage}
            onPageSizeChange={table.changePageSize}
            onPreviousPage={table.previousPage}
            page={table.page}
            pageJumpKey={`lots:${filters.search}:${table.status}`}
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
