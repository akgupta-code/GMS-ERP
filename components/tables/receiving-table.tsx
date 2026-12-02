"use client";

import { EyeIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { type MouseEvent, useCallback, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { RecordTableBody } from "@/components/tables/shared/record-table-body";
import { RecordTableControls } from "@/components/tables/shared/record-table-controls";
import { TablePagination } from "@/components/tables/shared/table-pagination";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableBody, TableCaption, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import { useServerTableState } from "@/hooks/use-server-table-state";
import { DEFAULT_PAGE_SIZE, type FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode, formatFactoryCodeList } from "@/lib/factory/factory-codes";
import { decimal, money } from "@/lib/factory/factory-operations";
import { receiptPreview } from "@/lib/factory/receipt-detail-view";
import {
  type AccessRole,
  canDeleteRecord,
  canEditSection,
  getSectionColumns,
} from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import { useReceiptFilterOptions } from "@/queries/receipts/use-receipt-filter-options";
import { useReceiptTable } from "@/queries/receipts/use-receipt-table";
import type { ReceiptFilterOptions, ReceiptTableParams, ReceiptTableRow } from "@/types/receipt";
import type { RecordRowMobileSummary } from "@/types/record-rows";
import type { RecordTableControlsInput, TableFilters } from "@/types/record-table";
import { errorMessage } from "@/utils/error-message";
import { formatCompactDisplayDateTime, formatDisplayDateTime } from "@/utils/format-date";
import { isNumericRecordTableColumn, isTableLoading } from "@/utils/record-table";

const SECTION = "receiving";

/** `getReceivingVolumeText`: the summed volume, or the pending marker while a block is unmeasured. */
function volumeText(row: ReceiptTableRow): string {
  if (row.volume === null) {
    return "Pending measurement";
  }
  const suffix = row.legacyDimensions ? " · Includes legacy dimensions" : "";
  return `${decimal(Number(row.volume), 3)} m³${suffix}`;
}

/** The phone list's summary line: the block codes and the receipt's actual volume. */
function receiptSummary(row: ReceiptTableRow): RecordRowMobileSummary {
  return {
    kind: "text",
    text: `${formatFactoryCodeList(row.blockCodes.join(", "))} · Actual ${volumeText(row)}`,
  };
}

/** The record the phone list renders, built from the server row's block lines. */
function mobileRecord(row: ReceiptTableRow, role: AccessRole): FactoryRecord {
  return {
    date: row.receivedAt.slice(0, 10),
    id: row.id,
    material: row.material,
    operation: {
      id: row.id,
      lines: row.lines.map((line) => ({
        id: line.blockCode,
        values: { height: line.height, length: line.length, width: line.width },
      })),
      selectedIds: row.blockCodes,
      values: { received: row.receivedAt },
    },
    party: row.carrierName,
    quantity: String(row.blockCodes.length),
    related: row.quarryName,
    rowData: {
      capabilities: {
        canDelete: canDeleteRecord(role) && row.canDelete,
        canEdit: canEditSection(role, SECTION),
      },
      detailPreview: receiptPreview(row),
      summary: receiptSummary(row),
      target: { id: row.receiptId, version: row.version },
    },
  };
}

/** One receipt's operation column, computed by the read exactly as the summary cell prints it. */
function columnValue(label: string, row: ReceiptTableRow): string {
  if (label === "Block codes") {
    return formatFactoryCodeList(row.blockCodes.join(", "));
  }
  if (label === "Source quarry") {
    return row.quarryName;
  }
  if (label === "Vehicle No.") {
    return row.vehicleNo ?? "—";
  }
  if (label === "Actual received volume") {
    return volumeText(row);
  }
  if (label === "Transport charge") {
    return row.transportCharge === null ? "—" : money(Number(row.transportCharge));
  }
  return "—";
}

function receiptParams(filters: TableFilters, q: string): ReceiptTableParams {
  return {
    facets: {
      carrier: filters.facets?.carrier ?? [],
      colour: filters.facets?.colour ?? [],
      measurement: filters.facets?.measurement ?? [],
      quarry: filters.facets?.quarry ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    to: filters.to || null,
  };
}

/** The facet values the filter sheet lists, from the server's unfiltered option set. */
function receiptFacetValues(options: ReceiptFilterOptions | undefined) {
  return {
    carrier: options?.carriers ?? [],
    colour: options?.colours ?? [],
    // Measurement is a closed pair of labels, not a stored value.
    measurement: ["complete", "pending"],
    quarry: options?.quarries ?? [],
  };
}

/** The read's own failure; nothing else feeds this surface any more. */
function readFailure(tableError: unknown, optionsError: unknown): string | null {
  if (tableError) {
    return errorMessage(tableError, "Receipts could not be loaded.");
  }
  if (optionsError) {
    return errorMessage(optionsError, "Receipt filters could not be loaded.");
  }
  return null;
}

interface ReceivingRowProps {
  canDelete: boolean;
  canEdit: boolean;
  cellSpacing: string;
  columns: string[];
  onDelete: (event: MouseEvent<HTMLElement>) => void;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  row: ReceiptTableRow;
  selected: boolean;
}

function ReceivingRow({
  canDelete,
  canEdit,
  cellSpacing,
  columns,
  onDelete,
  onEdit,
  onSelect,
  row,
  selected,
}: ReceivingRowProps) {
  return (
    <TableRow data-state={selected ? "selected" : undefined}>
      <TableCell
        className={cn(
          "sticky left-0 z-10 min-w-36 bg-card pl-4 shadow-[1px_0_0_var(--border)] transition-colors",
          cellSpacing
        )}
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
      <TableCell className={cellSpacing}>{row.material}</TableCell>
      <TableCell className={cellSpacing}>
        <span className="text-muted-foreground">{row.carrierName}</span>
      </TableCell>
      {columns.map((label) => {
        const value = columnValue(label, row);
        return (
          <TableCell
            className={cn(
              "max-w-56 tabular-nums",
              isNumericRecordTableColumn(label) && "text-right",
              cellSpacing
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
        <TableCell className={cn("text-right tabular-nums", cellSpacing)}>
          {String(row.blockCodes.length)}
        </TableCell>
      )}
      <TableCell className={cn("w-36 min-w-36 max-w-36 whitespace-nowrap", cellSpacing)}>
        <span
          className="text-muted-foreground tabular-nums"
          title={formatDisplayDateTime(row.receivedAt)}
        >
          {formatCompactDisplayDateTime(row.receivedAt)}
        </span>
      </TableCell>
      <TableCell className={cn("pr-4", cellSpacing)}>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                aria-label={`Actions for ${formatFactoryCode(row.id)}`}
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem data-record={row.id} onClick={onSelect}>
                <EyeIcon aria-hidden="true" />
                View record
              </DropdownMenuItem>
              {canEdit ? (
                <DropdownMenuItem data-record={row.id} onClick={onEdit}>
                  <PencilIcon aria-hidden="true" />
                  Edit record
                </DropdownMenuItem>
              ) : null}
              {canDelete && row.canDelete ? (
                <DropdownMenuItem data-record={row.id} onClick={onDelete} variant="destructive">
                  <Trash2Icon aria-hidden="true" />
                  Delete record
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

interface ReceivingTableProps {
  filters: TableFilters;
  onDelete: (record: FactoryRecord) => void;
  onEdit: (record: FactoryRecord) => void;
  onFiltersChange: (filters: TableFilters) => void;
  onNewBlock: () => void;
  onSelect: (record: FactoryRecord) => void;
  pendingCount: number;
  selectedId: string | null;
  /** The signed-in member the API read addresses. */
  userId: string;
}

export function ReceivingTable({
  filters,
  onDelete,
  onEdit,
  onFiltersChange,
  onNewBlock,
  onSelect,
  pendingCount,
  selectedId,
  userId,
}: ReceivingTableProps) {
  const { role } = useRole();
  const config = RECORD_SECTION_CONFIG[SECTION];
  const optionsQuery = useReceiptFilterOptions(userId);
  const tableQuery = useReceiptTable(userId, receiptParams(filters, filters.search.trim()));
  const tableLoading = isTableLoading(tableQuery) || optionsQuery.isPending;
  const table = useServerTableState({
    config,
    facetValues: receiptFacetValues(optionsQuery.data),
    filters,
    isAdmin: role === "admin",
    onFiltersChange,
    section: SECTION,
    total: tableQuery.data?.total ?? 0,
    totalReady: !(tableLoading || tableQuery.error || optionsQuery.error),
  });
  const rows = tableQuery.data?.receipts ?? [];
  const loading = tableQuery.isPending || optionsQuery.isPending;
  const pageRecords = useMemo(() => rows.map((row) => mobileRecord(row, role)), [rows, role]);
  const recordById = useMemo(
    () => new Map(pageRecords.map((record) => [record.id, record])),
    [pageRecords]
  );
  const canEdit = canEditSection(role, SECTION);
  const canDelete = canDeleteRecord(role);
  const operationColumns = getSectionColumns(role, SECTION);
  const columnCount = 3 + operationColumns.length + 2;
  const skeletonColumns = 3 + (operationColumns.length || 1) + 2;
  const cellSpacing = "py-2.5";

  const refetchTable = tableQuery.refetch;
  const refetchOptions = optionsQuery.refetch;
  const retry = useCallback(async () => {
    await Promise.all([refetchTable(), refetchOptions()]);
  }, [refetchOptions, refetchTable]);

  const failure = readFailure(tableQuery.error, optionsQuery.error);
  const selectRow = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const id = event.currentTarget.dataset.record;
      const record = id ? recordById.get(id) : undefined;
      if (record) onSelect(record);
    },
    [onSelect, recordById]
  );
  const editRow = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const id = event.currentTarget.dataset.record;
      const record = id ? recordById.get(id) : undefined;
      if (record) onEdit(record);
    },
    [onEdit, recordById]
  );
  const deleteRow = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const id = event.currentTarget.dataset.record;
      const record = id ? recordById.get(id) : undefined;
      if (record) onDelete(record);
    },
    [onDelete, recordById]
  );
  const input: RecordTableControlsInput = {
    listLoading: tableLoading,
    loadError: failure,
    loading,
    onNewBlock,
    onRetry: retry,
    onSelect,
    pendingCount,
    section: SECTION,
    selectedId,
  };

  return (
    <section
      aria-labelledby="records-heading"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <RecordTableControls
        columnControlsTargetId="receiving-table-column-controls"
        input={input}
        table={{ ...table, handleSelect: selectRow, visible: pageRecords }}
      />
      <div
        className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto"
        id="records"
      >
        <Table
          columnControlsTargetId="receiving-table-column-controls"
          customizableColumns
          tableId="receiving-table"
        >
          <TableCaption className="sr-only">{config.label} records</TableCaption>
          <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
            <TableRow>
              <TableHead
                className="sticky left-0 z-30 w-36 min-w-36 bg-muted pl-4 shadow-[1px_0_0_var(--border)]"
                data-pinned="left"
              >
                <span className="font-semibold text-xs">{config.idLabel}</span>
              </TableHead>
              <TableHead className="min-w-36">
                <span className="font-semibold text-xs">Colour</span>
              </TableHead>
              <TableHead className="min-w-40">
                <span className="font-semibold text-xs">{config.partyLabel}</span>
              </TableHead>
              {operationColumns.map((label) => (
                <TableHead
                  className={cn("min-w-32", isNumericRecordTableColumn(label) && "text-right")}
                  key={label}
                >
                  <span className="font-semibold text-xs">{label}</span>
                </TableHead>
              ))}
              {operationColumns.length === 0 ? (
                <TableHead className="w-24 text-right">
                  <span className="font-semibold text-xs">{config.quantityLabel}</span>
                </TableHead>
              ) : null}
              <TableHead className="w-36 min-w-36 max-w-36 whitespace-nowrap">
                <span className="font-semibold text-xs">{config.dateLabel}</span>
              </TableHead>
              <TableHead className="w-12 pr-4">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <RecordTableBody
            columnCount={columnCount}
            error={failure}
            label="Loading blocks received"
            loading={tableLoading}
            onRetry={retry}
            skeletonColumns={skeletonColumns}
          >
            <TableBody>
              {rows.map((row) => (
                <ReceivingRow
                  canDelete={canDelete}
                  canEdit={canEdit}
                  cellSpacing={cellSpacing}
                  columns={operationColumns}
                  key={row.id}
                  onDelete={deleteRow}
                  onEdit={editRow}
                  onSelect={selectRow}
                  row={row}
                  selected={selectedId === row.id}
                />
              ))}
            </TableBody>
            {rows.length === 0 ? (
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
            ) : null}
          </RecordTableBody>
        </Table>
        {tableLoading || failure === null ? (
          <TablePagination
            loading={loading}
            onJumpToPage={table.jumpToPage}
            onNextPage={table.nextPage}
            onPageSizeChange={table.changePageSize}
            onPreviousPage={table.previousPage}
            page={table.page}
            pageJumpKey={`receiving:${filters.search}:all`}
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
