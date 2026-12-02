"use client";

import { CheckIcon } from "lucide-react";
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
  RECORD_TABLE_DEFAULT_HIDDEN,
  SAWING_OUTPUT_DIFFERENCE_THRESHOLD,
} from "@/constants/record-presentation";
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import { useServerTableState } from "@/hooks/use-server-table-state";
import {
  DEFAULT_PAGE_SIZE,
  type FactoryRecord,
  formatFactoryRecordDate,
  formatFactoryRecordDateFull,
} from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, formatDurationHours, money, wastageText } from "@/lib/factory/factory-operations";
import { sawingPreview } from "@/lib/factory/sawing-detail-view";
import { type AccessRole, canDeleteRecord, getSectionColumns } from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import { useSawingFilterOptions } from "@/queries/sawing/use-sawing-filter-options";
import { useSawingTable } from "@/queries/sawing/use-sawing-table";
import type { RecordTableControlsInput, TableFilters } from "@/types/record-table";
import type { SawingFilterOptions, SawingTableParams, SawingTableRow } from "@/types/sawing";
import { errorMessage } from "@/utils/error-message";
import { pluralize } from "@/utils/pluralize";
import { isNumericRecordTableColumn, isTableLoading } from "@/utils/record-table";

interface SawingRecord extends FactoryRecord {
  /** The server-computed cells this row renders. */
  row: SawingTableRow;
}

function sawingRecord(row: SawingTableRow, role: AccessRole): SawingRecord {
  return {
    date: row.sawedIn.slice(0, 10),
    id: row.id,
    material: row.colourName,
    // The mobile list reads the piece and the IN date from the operation.
    operation: {
      id: row.id,
      lines: [],
      selectedIds: [],
      values: { in: row.sawedIn, piece: row.pieceCode },
    },
    party: row.machineName,
    quantity: String(row.slabCount),
    related: row.pieceCode,
    row,
    rowData: {
      capabilities: { canDelete: canDeleteRecord(role) && row.canDelete },
      detailPreview: sawingPreview(row),
      target: { id: row.sawingId, version: row.version },
    },
  };
}

function sawingSummary(row: SawingTableRow): Map<string, string> {
  const inputVolume = Number(row.inputVolume);
  const summary: [string, string][] = [
    ["Thickness", `${row.thickness} mm`],
    ["Output / ideal", `${row.slabCount} / ${pluralize(row.idealCount, "slab")}`],
    ["Duration", formatDurationHours(Number(row.hours))],
    ["Output area", `${decimal(Number(row.outputArea))} sq. ft.`],
    ["Dimensional wastage", wastageText(Number(row.dimensionalWastage), inputVolume)],
    ["Sawing wastage", wastageText(Number(row.sawingWastage), inputVolume)],
  ];
  if (row.sawingCost !== null) {
    summary.push(["Sawing cost", money(Number(row.sawingCost))]);
  }
  return new Map(summary);
}

function sawingParams(filters: TableFilters, q: string): SawingTableParams {
  return {
    facets: {
      colour: filters.facets?.colour ?? [],
      machine: filters.facets?.machine ?? [],
      outputVariance: filters.facets?.outputVariance ?? [],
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
function sawingFacetValues(options: SawingFilterOptions | undefined) {
  return {
    colour: options?.colours ?? [],
    machine: options?.machines ?? [],
    outputVariance: options?.outputVariance ?? [],
    quarry: options?.quarries ?? [],
  };
}

/** The first read failure, in table-first order. */
function sawingErrorText(
  loading: boolean,
  tableError: unknown,
  optionsError: unknown
): string | null {
  if (loading) return null;
  if (tableError) return errorMessage(tableError, "Sawing jobs could not be loaded.");
  if (optionsError) return errorMessage(optionsError, "Sawing filters could not be loaded.");
  return null;
}

interface SawingTableProps {
  embedded?: boolean;
  filters: TableFilters;
  onDelete: (record: FactoryRecord) => void;
  onEdit: (record: FactoryRecord) => void;
  onFiltersChange: (filters: TableFilters) => void;
  onNewBlock: () => void;
  onSelect: (record: FactoryRecord) => void;
  pendingCount: number;
  selectedId: string | null;
}

interface SawingSummaryValueProps {
  label: string;
  outputDifference: number | undefined;
  summary: Map<string, string>;
}

interface SawingOutputDifferenceProps {
  difference: number;
}

function SawingOutputDifference({ difference }: SawingOutputDifferenceProps) {
  if (difference === 0) {
    return (
      <span className="inline-flex shrink-0 items-center text-success">
        <CheckIcon aria-hidden="true" className="size-3.5" />
        <span className="sr-only">Output matches ideal</span>
      </span>
    );
  }

  const flagged = Math.abs(difference) > SAWING_OUTPUT_DIFFERENCE_THRESHOLD;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-muted-foreground text-xs">
      <span>
        <span className="sr-only">Difference: </span>({difference > 0 ? "+" : ""}
        {difference})
      </span>
      {flagged ? (
        <>
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-destructive" />
          <span className="sr-only">
            Difference exceeds {SAWING_OUTPUT_DIFFERENCE_THRESHOLD} slabs
          </span>
        </>
      ) : null}
    </span>
  );
}

function SawingSummaryValue({ label, outputDifference, summary }: SawingSummaryValueProps) {
  const value = summary.get(label) ?? "—";
  const [wastageVolume, wastagePercentage] = value.split(" · ");
  const isWastage = label === "Dimensional wastage" || label === "Sawing wastage";
  const displayValue = isWastage && wastagePercentage ? wastageVolume : value;
  return (
    <div className="flex flex-col gap-1">
      <div
        className={cn(
          "flex items-center gap-2",
          isNumericRecordTableColumn(label) && "justify-end"
        )}
      >
        <span
          className={cn(
            "block truncate",
            (label === "Output / ideal" || label === "Sawing cost" || isWastage) && "font-semibold"
          )}
          title={value}
        >
          {displayValue}
        </span>
        {label === "Output / ideal" && outputDifference !== undefined ? (
          <SawingOutputDifference difference={outputDifference} />
        ) : null}
      </div>
      {label === "Output / ideal" ? (
        <span className="text-muted-foreground text-xs">{summary.get("Output area") ?? "—"}</span>
      ) : null}
      {isWastage && wastagePercentage ? (
        <span className="text-right text-muted-foreground text-xs">{wastagePercentage}</span>
      ) : null}
    </div>
  );
}

interface SawingBodyRowProps {
  actionRecord: FactoryRecord;
  columns: string[];
  onDelete: (record: FactoryRecord) => void;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  record: SawingRecord;
  role: AccessRole;
  selected: boolean;
  showStatus: boolean;
}

function SawingBodyRow({
  actionRecord,
  columns,
  onDelete,
  onEdit,
  onSelect,
  record,
  role,
  selected,
  showStatus,
}: SawingBodyRowProps) {
  const summary = sawingSummary(record.row);
  const outputDifference = record.row.slabCount - record.row.idealCount;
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
        {record.operation?.values.piece ? (
          <span className="block text-muted-foreground text-xs">
            {formatFactoryCode(record.operation.values.piece)}
          </span>
        ) : null}
      </TableCell>
      <TableCell className="py-2.5">{record.material}</TableCell>
      <TableCell className="py-2.5">
        <span className="text-muted-foreground">{record.party}</span>
      </TableCell>
      {columns.map((label) => (
        <TableCell
          className={cn(
            "max-w-56 py-2.5 tabular-nums",
            isNumericRecordTableColumn(label) && "text-right"
          )}
          key={label}
        >
          <SawingSummaryValue label={label} outputDifference={outputDifference} summary={summary} />
        </TableCell>
      ))}
      {columns.length === 0 && (
        <TableCell className="py-2.5 text-right tabular-nums">{record.quantity}</TableCell>
      )}
      <TableCell className="w-36 min-w-36 max-w-36 whitespace-nowrap py-2.5">
        <span
          className="text-muted-foreground tabular-nums"
          title={formatFactoryRecordDateFull("sawing", record)}
        >
          {formatFactoryRecordDate("sawing", record)}
        </span>
      </TableCell>
      {showStatus ? (
        <TableCell className="py-2.5">
          <RecordStatusBadge section="sawing" status={record.status} />
        </TableCell>
      ) : null}
      <TableCell className={cn("pr-4", "py-2.5")}>
        <RecordRowActions
          onDelete={onDelete}
          onEdit={onEdit}
          onSelect={onSelect}
          record={actionRecord}
          role={role}
          section="sawing"
        />
      </TableCell>
    </TableRow>
  );
}

export function SawingTable(props: SawingTableProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const config = RECORD_SECTION_CONFIG.sawing;
  const { filters } = props;
  const optionsQuery = useSawingFilterOptions(userId);
  const tableQuery = useSawingTable(userId, sawingParams(filters, filters.search.trim()));
  const tableLoading = isTableLoading(tableQuery) || optionsQuery.isPending;
  const table = useServerTableState({
    config,
    facetValues: sawingFacetValues(optionsQuery.data),
    filters,
    isAdmin: role === "admin",
    onFiltersChange: props.onFiltersChange,
    section: "sawing",
    total: tableQuery.data?.total ?? 0,
    totalReady: !(tableLoading || tableQuery.error || optionsQuery.error),
  });
  const rows = tableQuery.data?.rows ?? [];
  const visible = useMemo(() => rows.map((row) => sawingRecord(row, role)), [role, rows]);
  const recordById = useMemo(
    () => new Map(visible.map((record) => [record.id, record])),
    [visible]
  );
  const loading = tableQuery.isPending || optionsQuery.isPending;
  const operationColumns = getSectionColumns(role, "sawing");
  const sawingColumns = operationColumns.filter((label) => label !== "Dressed piece");
  const columnCount = (operationColumns.length ? operationColumns.length + 6 : 7) - 1;
  const skeletonColumns =
    3 + (sawingColumns.length || 1) + 1 + Number(config.statuses.length > 0) + 1;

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

  const errorText = sawingErrorText(tableLoading, tableQuery.error, optionsQuery.error);
  const input: RecordTableControlsInput = {
    embedded: props.embedded,
    listLoading: tableLoading,
    loadError: errorText,
    loading,
    onNewBlock: props.onNewBlock,
    onSelect: props.onSelect,
    pendingCount: props.pendingCount,
    section: "sawing",
    selectedId: props.selectedId,
  };

  return (
    <section
      aria-labelledby="records-heading"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <RecordTableControls
        columnControlsTargetId="sawing-table-column-controls"
        input={input}
        table={{ ...table, handleSelect, visible }}
      />
      <div
        className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto"
        id="records"
      >
        <Table
          columnControlsTargetId="sawing-table-column-controls"
          customizableColumns
          defaultHiddenColumns={RECORD_TABLE_DEFAULT_HIDDEN.sawing}
          tableId="sawing-table"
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
              {sawingColumns.map((label) => (
                <TableHead
                  className={cn("min-w-32", isNumericRecordTableColumn(label) && "text-right")}
                  key={label}
                >
                  <span className="font-semibold text-xs">{label}</span>
                </TableHead>
              ))}
              {sawingColumns.length === 0 && (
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
            label="Loading sawing jobs"
            loading={tableLoading}
            onRetry={retry}
            skeletonColumns={skeletonColumns}
          >
            <TableBody>
              {visible.map((record) => (
                <SawingBodyRow
                  actionRecord={record}
                  columns={sawingColumns}
                  key={record.id}
                  onDelete={props.onDelete}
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
                  <TableCell
                    colSpan={columnCount - Number(operationColumns.includes("Dressed piece"))}
                  >
                    <RecordEmptyState
                      hasRecords={(tableQuery.data?.total ?? 0) > 0 || table.hasActiveFilters}
                      onClearFilters={table.clearFilters}
                      section="sawing"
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
            pageJumpKey={`sawing:${filters.search}:${table.status}`}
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
