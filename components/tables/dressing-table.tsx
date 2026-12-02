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
import {
  RECORD_TABLE_COLUMN_LABELS,
  RECORD_TABLE_DEFAULT_HIDDEN,
} from "@/constants/record-presentation";
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import { useServerTableState } from "@/hooks/use-server-table-state";
import {
  DEFAULT_PAGE_SIZE,
  type FactoryRecord,
  formatFactoryRecordDate,
  formatFactoryRecordDateFull,
} from "@/lib/factory/data";
import { dressingPreview } from "@/lib/factory/dressing-detail-view";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, money } from "@/lib/factory/factory-operations";
import { resolveRecordRowFlags } from "@/lib/factory/record-rows";
import { type AccessRole, canDeleteRecord, getSectionColumns } from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import { useDressingFilterOptions } from "@/queries/dressing/use-dressing-filter-options";
import { useDressingTable } from "@/queries/dressing/use-dressing-table";
import type {
  DressingFilterOptions,
  DressingTableParams,
  DressingTableRow,
} from "@/types/dressing";
import type { RecordTableControlsInput, TableFilters } from "@/types/record-table";
import { errorMessage } from "@/utils/error-message";
import { isNumericRecordTableColumn, isTableLoading } from "@/utils/record-table";

const EMPTY_ROWS: DressingTableRow[] = [];
const CELL_SPACING = "py-2.5";

/** The table's own read failure; nothing else feeds this surface any more. */
function tableLoadError(loading: boolean, readError: unknown): string | null {
  if (loading) return null;
  return readError ? errorMessage(readError, "Dressing entries could not be loaded.") : null;
}

function dressingParams(filters: TableFilters, q: string): DressingTableParams {
  return {
    facets: {
      colour: filters.facets?.colour ?? [],
      inputType: filters.facets?.inputType ?? [],
      machine: filters.facets?.machine ?? [],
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
function dressingFacetValues(options: DressingFilterOptions | undefined) {
  return {
    colour: options?.colours ?? [],
    inputType: options?.inputTypes ?? [],
    machine: options?.machines ?? [],
    quarry: options?.quarries ?? [],
  };
}

/** The `dressingSummary` cells for one server row, in the same labels the columns read. */
function dressingSummaryValues(row: DressingTableRow): Map<string, string> {
  const summary = new Map<string, string>();
  summary.set("Machine", row.machines);
  summary.set("Cuts", String(row.cuts));
  summary.set("Input dimensions", `${row.inputLength} × ${row.inputWidth} × ${row.inputHeight} cm`);
  summary.set("Input volume", `${decimal(Number(row.inputVolume), 3)} m³`);
  summary.set("Output pieces", String(row.outputCount));
  summary.set("Dressed volume", `${decimal(Number(row.outputVolume), 3)} m³`);
  summary.set(
    "Dressing wastage",
    `${decimal(Number(row.wastage), 3)} m³ · ${decimal(Number(row.wastagePercent))}%`
  );
  if (row.dressingCost !== null) {
    summary.set("Dressing cost", money(Number(row.dressingCost)));
  }
  return summary;
}

interface DressingSummaryValueProps {
  label: string;
  summary: Map<string, string>;
}

function DressingSummaryValue({ label, summary }: DressingSummaryValueProps) {
  const value = summary.get(label) ?? "—";
  const pieceUnit = value === "1" ? " piece" : " pieces";
  const [wastageVolume, wastagePercentage] = value.split(" · ");
  let displayValue = value;
  if (label === "Output pieces") displayValue = `${value}${pieceUnit}`;
  else if (label === "Dressing wastage" && wastagePercentage) displayValue = wastageVolume;
  let secondary: string | undefined;
  if (label === "Output pieces") secondary = summary.get("Dressed volume");
  if (label === "Input dimensions") secondary = summary.get("Input volume");
  if (label === "Dressing wastage") secondary = wastagePercentage;
  return (
    <div className="flex flex-col gap-1">
      <span
        className={cn(
          "block truncate",
          (label === "Output pieces" ||
            label === "Dressing cost" ||
            label === "Dressing wastage") &&
            "font-semibold",
          label === "Machine" && "text-muted-foreground"
        )}
        title={value}
      >
        {displayValue}
      </span>
      {secondary ? <span className="text-muted-foreground text-xs">{secondary}</span> : null}
    </div>
  );
}

/** The record the row's actions and the phone list read, built from the server's own row. */
function dressingRecord(row: DressingTableRow, role: AccessRole): FactoryRecord {
  return {
    date: row.dressedAt.slice(0, 10),
    id: row.dressingCode,
    material: row.colour,
    operation: {
      id: row.dressingCode,
      lines: [],
      selectedIds: [],
      values: { block: row.inputCode, dressed: row.dressedAt },
    },
    party: row.inputCode,
    quantity: String(row.outputCount),
    related: row.machines,
    rowData: {
      capabilities: { canDelete: canDeleteRecord(role) && row.canDelete },
      detailPreview: dressingPreview(row),
      target: { id: row.dressingId, version: row.version },
    },
  };
}

interface DressingRowProps {
  columns: string[];
  onDelete: (event: MouseEvent<HTMLElement>) => void;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  record: FactoryRecord;
  role: AccessRole;
  row: DressingTableRow;
  selectedId: string | null;
}

function DressingRow({
  columns,
  onDelete,
  onEdit,
  onSelect,
  record,
  role,
  row,
  selectedId,
}: DressingRowProps) {
  const summary = dressingSummaryValues(row);
  const { canDelete, canEdit } = resolveRecordRowFlags({
    record,
    role,
    section: "pieces",
  });
  return (
    <TableRow data-state={selectedId === row.dressingCode ? "selected" : undefined}>
      <TableCell
        className={cn(
          "sticky left-0 z-10 min-w-36 bg-card pl-4 shadow-[1px_0_0_var(--border)] transition-colors",
          CELL_SPACING
        )}
        data-pinned="left"
      >
        <Button
          className="justify-start p-0"
          data-record={row.dressingCode}
          onClick={onSelect}
          size="sm"
          variant="ghost"
        >
          <span className="font-semibold tabular-nums">{formatFactoryCode(row.dressingCode)}</span>
        </Button>
        {row.inputCode ? (
          <span className="block text-muted-foreground text-xs">{row.inputCode}</span>
        ) : null}
      </TableCell>
      <TableCell className={CELL_SPACING}>{row.colour}</TableCell>
      {columns.map((label) => (
        <TableCell
          className={cn(
            "max-w-56 tabular-nums",
            isNumericRecordTableColumn(label) && "text-right",
            CELL_SPACING
          )}
          key={label}
        >
          <DressingSummaryValue label={label} summary={summary} />
        </TableCell>
      ))}
      {columns.length === 0 && (
        <TableCell className={cn("text-right tabular-nums", CELL_SPACING)}>
          {row.outputCount}
        </TableCell>
      )}
      <TableCell className={cn("w-36 min-w-36 max-w-36 whitespace-nowrap", CELL_SPACING)}>
        <span
          className="text-muted-foreground tabular-nums"
          title={formatFactoryRecordDateFull("pieces", record)}
        >
          {formatFactoryRecordDate("pieces", record)}
        </span>
      </TableCell>
      <TableCell className={cn("pr-4", CELL_SPACING)}>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                aria-label={`Actions for ${formatFactoryCode(row.dressingCode)}`}
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem data-record={row.dressingCode} onClick={onSelect}>
                <EyeIcon aria-hidden="true" />
                View record
              </DropdownMenuItem>
              {canEdit ? (
                <DropdownMenuItem data-record={row.dressingCode} onClick={onEdit}>
                  <PencilIcon aria-hidden="true" />
                  Edit record
                </DropdownMenuItem>
              ) : null}
              {canDelete ? (
                <DropdownMenuItem
                  data-record={row.dressingCode}
                  onClick={onDelete}
                  variant="destructive"
                >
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

interface DressingTableProps {
  filters: TableFilters;
  onDelete: (record: FactoryRecord) => void;
  onEdit: (record: FactoryRecord) => void;
  onFiltersChange: (filters: TableFilters) => void;
  onSelect: (record: FactoryRecord) => void;
  selectedId: string | null;
  /** The signed-in member the API read addresses. */
  userId: string;
}

export function DressingTable({
  filters,
  onDelete,
  onEdit,
  onFiltersChange,
  onSelect,
  selectedId,
  userId,
}: DressingTableProps) {
  const { role } = useRole();
  const config = RECORD_SECTION_CONFIG.pieces;
  const optionsQuery = useDressingFilterOptions(userId);
  const table = useDressingTable(userId, dressingParams(filters, filters.search.trim()));
  const tableLoading = isTableLoading(table) || optionsQuery.isPending;
  const state = useServerTableState({
    config,
    facetValues: dressingFacetValues(optionsQuery.data),
    filters,
    isAdmin: role === "admin",
    onFiltersChange,
    section: "pieces",
    total: table.data?.total ?? 0,
    totalReady: !(tableLoading || table.error || optionsQuery.error),
  });
  const rows = table.data?.rows ?? EMPTY_ROWS;
  const loading = table.isPending || optionsQuery.isPending;
  const refetchTable = table.refetch;
  const refetchOptions = optionsQuery.refetch;
  const retry = useCallback(async () => {
    await Promise.all([refetchTable(), refetchOptions()]);
  }, [refetchOptions, refetchTable]);
  const pageRecords = useMemo(() => rows.map((row) => dressingRecord(row, role)), [role, rows]);
  const recordsById = useMemo(
    () => new Map(pageRecords.map((record) => [record.id, record])),
    [pageRecords]
  );
  const readRecord = useCallback(
    (element: HTMLElement) => recordsById.get(element.dataset.record ?? ""),
    [recordsById]
  );
  const handleSelect = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const record = readRecord(event.currentTarget);
      if (record) onSelect(record);
    },
    [onSelect, readRecord]
  );
  const handleEdit = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const record = readRecord(event.currentTarget);
      if (record) onEdit(record);
    },
    [onEdit, readRecord]
  );
  const handleDelete = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const record = readRecord(event.currentTarget);
      if (record) onDelete(record);
    },
    [onDelete, readRecord]
  );
  const operationColumns = getSectionColumns(role, "pieces");
  const dressingColumns = operationColumns.filter((label) => label !== "Original dimensions");
  const columnCount = (operationColumns.length ? operationColumns.length + 6 : 7) - 1;
  const skeletonColumns = 2 + (dressingColumns.length || 1) + 2;
  const readError = table.error ?? optionsQuery.error;
  const loadError = tableLoadError(tableLoading, readError);
  const input: RecordTableControlsInput = {
    embedded: true,
    listLoading: tableLoading,
    loadError,
    onRetry: retry,
    onSelect,
    section: "pieces",
    selectedId,
  };

  return (
    <section
      aria-labelledby="records-heading"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <RecordTableControls
        columnControlsTargetId="dressing-table-column-controls"
        input={input}
        table={{ ...state, handleSelect, visible: pageRecords, visibleCount: rows.length }}
      />
      <div
        className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto"
        id="records"
      >
        <Table
          columnControlsTargetId="dressing-table-column-controls"
          customizableColumns
          defaultHiddenColumns={RECORD_TABLE_DEFAULT_HIDDEN.dressing}
          tableId="dressing-table"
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
              {dressingColumns.map((label) => (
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
              {dressingColumns.length === 0 && (
                <TableHead className="w-24 text-right">
                  <span className="font-semibold text-xs">{config.quantityLabel}</span>
                </TableHead>
              )}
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
            error={loadError}
            label="Loading dressing entries"
            loading={tableLoading}
            onRetry={retry}
            skeletonColumns={skeletonColumns}
          >
            <TableBody>
              {rows.map((row) => (
                <DressingRow
                  columns={dressingColumns}
                  key={row.dressingCode}
                  onDelete={handleDelete}
                  onEdit={handleEdit}
                  onSelect={handleSelect}
                  record={dressingRecord(row, role)}
                  role={role}
                  row={row}
                  selectedId={selectedId}
                />
              ))}
            </TableBody>
            {rows.length === 0 && (
              <TableBody>
                <TableRow>
                  <TableCell
                    colSpan={
                      columnCount - 1 - Number(operationColumns.includes("Original dimensions"))
                    }
                  >
                    <RecordEmptyState
                      hasRecords={(table.data?.total ?? 0) > 0 || state.hasActiveFilters}
                      onClearFilters={state.clearFilters}
                      section="pieces"
                    />
                  </TableCell>
                </TableRow>
              </TableBody>
            )}
          </RecordTableBody>
        </Table>
        {loadError === null ? (
          <TablePagination
            loading={loading}
            onJumpToPage={state.jumpToPage}
            onNextPage={state.nextPage}
            onPageSizeChange={state.changePageSize}
            onPreviousPage={state.previousPage}
            page={state.page}
            pageJumpKey={`pieces:${filters.search}:all`}
            pageSize={state.pageSize}
            pages={state.pages}
            recordCount={state.recordCount}
            start={state.start}
            visibleCount={rows.length}
          />
        ) : null}
      </div>
    </section>
  );
}
