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
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import { useServerTableState } from "@/hooks/use-server-table-state";
import {
  DEFAULT_PAGE_SIZE,
  type FactoryRecord,
  formatFactoryRecordDate,
  formatFactoryRecordDateFull,
  type RecordStatus,
} from "@/lib/factory/data";
import { formatFactoryCode, formatFactoryCodeList } from "@/lib/factory/factory-codes";
import { decimal, money, slabArea } from "@/lib/factory/factory-operations";
import { slabPreview } from "@/lib/factory/slab-detail-view";
import { slabDimensionText } from "@/lib/factory/slab-dimensions";
import { type AccessRole, getSectionColumns } from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import { useSlabFilterOptions } from "@/queries/slabs/use-slab-filter-options";
import { useSlabTable } from "@/queries/slabs/use-slab-table";
import type { RecordTableControlsInput, TableFilters } from "@/types/record-table";
import type { SlabFilterOptions, SlabTableParams, SlabTableRow } from "@/types/slabs";
import { errorMessage } from "@/utils/error-message";
import { isNumericRecordTableColumn, isTableLoading } from "@/utils/record-table";

interface SlabRecord extends FactoryRecord {
  /** The server-computed cells this row renders. */
  row: SlabTableRow;
}

function slabRecord(row: SlabTableRow): SlabRecord {
  return {
    date: row.createdOn,
    id: row.id,
    material: row.colourName,
    operation: {
      id: row.id,
      lines: [],
      selectedIds: [],
      values: {
        ...(row.cost === null ? {} : { cost: row.cost }),
        dimensionUnit: "in",
        length: row.length,
        piece: row.pieceCode,
        quarry: row.quarryName,
        stage: row.stage,
        width: row.height,
        ...(row.lotCode === null ? {} : { lot: row.lotCode }),
      },
    },
    // An allocation stamps a lot's members with the lot's (empty) party; the rest stay output.
    party: row.lotCode === null ? "Sawing output" : "",
    quantity: "1",
    related: row.jobCode,
    row,
    // The phone list paints `Reserved` from the server row's own held flag, as the registry does.
    // The sheet's first paint comes from this row too; it never enters the query cache.
    rowData: { capabilities: { reserved: row.reserved }, detailPreview: slabPreview(row) },
    status: row.status as RecordStatus,
  };
}

/** The column cells `slabSummary` shows, from the row's own dimensions and frozen cost. */
function slabCells(row: SlabTableRow): Map<string, string> {
  const values = { dimensionUnit: "in", length: row.length, width: row.height };
  const cost = Number(row.cost);
  return new Map<string, string>([
    ["Slab dimensions", slabDimensionText(values)],
    ["Source quarry", row.quarryName],
    ["Source piece", formatFactoryCodeList(row.pieceCode)],
    ["Area", `${decimal(slabArea(values))} sq. ft.`],
    ["Accumulated cost", money(Number.isFinite(cost) ? cost : 0)],
  ]);
}

function slabParams(filters: TableFilters, q: string): SlabTableParams {
  return {
    facets: {
      colour: filters.facets?.colour ?? [],
      quarry: filters.facets?.quarry ?? [],
      stage: filters.facets?.stage ?? [],
      status: filters.status === "all" ? [] : [filters.status],
    },
    from: filters.from || null,
    heightMax: filters.heightMax ?? "",
    heightMin: filters.heightMin ?? "",
    lengthMax: filters.lengthMax ?? "",
    lengthMin: filters.lengthMin ?? "",
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    to: filters.to || null,
  };
}

/** The facet values the filter sheet lists, from the server's unfiltered option set. */
function slabFacetValues(options: SlabFilterOptions | undefined) {
  return {
    colour: options?.colours ?? [],
    quarry: options?.quarries ?? [],
    stage: options?.stages ?? [],
  };
}

/** The first read failure, in table-first order. */
function slabErrorText(
  loading: boolean,
  tableError: unknown,
  optionsError: unknown
): string | null {
  if (loading) return null;
  if (tableError) return errorMessage(tableError, "Slabs could not be loaded.");
  if (optionsError) return errorMessage(optionsError, "Slab filters could not be loaded.");
  return null;
}

interface SlabRegisterTableProps {
  filters: TableFilters;
  onEdit: (record: FactoryRecord) => void;
  onFiltersChange: (filters: TableFilters) => void;
  onNewBlock: () => void;
  onSelect: (record: FactoryRecord) => void;
  pendingCount: number;
  selectedId: string | null;
}

interface SlabBodyRowProps {
  actionRecord: FactoryRecord;
  columns: string[];
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  record: SlabRecord;
  role: AccessRole;
  selected: boolean;
  showStatus: boolean;
}

function SlabBodyRow({
  actionRecord,
  columns,
  onEdit,
  onSelect,
  record,
  role,
  selected,
  showStatus,
}: SlabBodyRowProps) {
  const cells = slabCells(record.row);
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
      {columns.length === 0 && (
        <TableCell className="py-2.5 text-right tabular-nums">{record.quantity}</TableCell>
      )}
      <TableCell className="w-36 min-w-36 max-w-36 whitespace-nowrap py-2.5">
        <span
          className="text-muted-foreground tabular-nums"
          title={formatFactoryRecordDateFull("slabs", record)}
        >
          {formatFactoryRecordDate("slabs", record)}
        </span>
      </TableCell>
      {showStatus ? (
        <TableCell className="py-2.5">
          <RecordStatusBadge section="slabs" status={record.status} />
        </TableCell>
      ) : null}
      <TableCell className="py-2.5 pr-4">
        <RecordRowActions
          onEdit={onEdit}
          onSelect={onSelect}
          record={actionRecord}
          role={role}
          section="slabs"
        />
      </TableCell>
    </TableRow>
  );
}

export function SlabRegisterTable(props: SlabRegisterTableProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const config = RECORD_SECTION_CONFIG.slabs;
  const { filters } = props;
  const optionsQuery = useSlabFilterOptions(userId);
  const tableQuery = useSlabTable(userId, slabParams(filters, filters.search.trim()));
  const tableLoading = isTableLoading(tableQuery) || optionsQuery.isPending;
  const table = useServerTableState({
    config,
    facetValues: slabFacetValues(optionsQuery.data),
    filters,
    isAdmin: role === "admin",
    onFiltersChange: props.onFiltersChange,
    section: "slabs",
    total: tableQuery.data?.total ?? 0,
    totalReady: !(tableLoading || tableQuery.error || optionsQuery.error),
  });
  const rows = tableQuery.data?.rows ?? [];
  const visible = useMemo(() => rows.map(slabRecord), [rows]);
  const recordById = useMemo(
    () => new Map(visible.map((record) => [record.id, record])),
    [visible]
  );
  const loading = tableQuery.isPending || optionsQuery.isPending;
  const operationColumns = getSectionColumns(role, "slabs");
  const columnCount = operationColumns.length > 0 ? operationColumns.length + 5 : 6;
  const skeletonColumns = 4 + (operationColumns.length || 1) + Number(config.statuses.length > 0);

  const refetchTable = tableQuery.refetch;
  const refetchOptions = optionsQuery.refetch;
  const retry = useCallback(async () => {
    await Promise.all([refetchTable(), refetchOptions()]);
  }, [refetchTable, refetchOptions]);
  const handleSelect = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const record = recordById.get(event.currentTarget.dataset.record ?? "");
      if (record) {
        props.onSelect(record);
      }
    },
    [props.onSelect, recordById]
  );
  const handleEdit = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const record = recordById.get(event.currentTarget.dataset.record ?? "");
      if (record) {
        props.onEdit(record);
      }
    },
    [props.onEdit, recordById]
  );

  const errorText = slabErrorText(tableLoading, tableQuery.error, optionsQuery.error);
  const input: RecordTableControlsInput = {
    listLoading: tableLoading,
    loadError: errorText,
    loading,
    onNewBlock: props.onNewBlock,
    onSelect: props.onSelect,
    pendingCount: props.pendingCount,
    section: "slabs",
    selectedId: props.selectedId,
  };

  return (
    <section
      aria-labelledby="records-heading"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <RecordTableControls
        columnControlsTargetId="slab-register-table-column-controls"
        input={input}
        table={{ ...table, handleSelect, visible }}
      />
      <div
        className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto"
        id="records"
      >
        <Table
          columnControlsTargetId="slab-register-table-column-controls"
          customizableColumns
          tableId="slab-register-table"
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
            error={errorText}
            label="Loading slabs"
            loading={tableLoading}
            onRetry={retry}
            skeletonColumns={skeletonColumns}
          >
            <TableBody>
              {visible.map((record) => (
                <SlabBodyRow
                  actionRecord={record}
                  columns={operationColumns}
                  key={record.id}
                  onEdit={handleEdit}
                  onSelect={handleSelect}
                  record={record}
                  role={role}
                  selected={props.selectedId === record.id}
                  showStatus={config.statuses.length > 0}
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
                      section="slabs"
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
            pageJumpKey={`slabs:${filters.search}:${table.status}`}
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
