"use client";

import { type MouseEvent, useCallback, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { getProcessingStageNumber } from "@/components/shared/processing-stage-flow";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { SlabReferenceList } from "@/components/shared/slab-reference-list";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { RecordRowActions } from "@/components/tables/shared/record-row-actions";
import { RecordTableBody } from "@/components/tables/shared/record-table-body";
import { RecordTableControls } from "@/components/tables/shared/record-table-controls";
import { TablePagination } from "@/components/tables/shared/table-pagination";
import { Button } from "@/components/ui/button";
import { TableBody, TableCaption, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { PROCESSING_STAGES } from "@/constants/consumables";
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
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { money } from "@/lib/factory/factory-operations";
import { processingPreview } from "@/lib/factory/processing-detail-view";
import { type AccessRole, getSectionColumns } from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import { useProcessingFilterOptions } from "@/queries/processing/use-processing-filter-options";
import { useProcessingTable } from "@/queries/processing/use-processing-table";
import type {
  ProcessingFilterOptions,
  ProcessingTableParams,
  ProcessingTableRow,
} from "@/types/processing";
import type {
  RecordTableControlsInput,
  RecordTableInput,
  TableFilters,
} from "@/types/record-table";
import { errorMessage } from "@/utils/error-message";
import { isNumericRecordTableColumn, isTableLoading } from "@/utils/record-table";

const CELL_SPACING = "py-2.5";
const EMPTY_ROWS: ProcessingTableRow[] = [];

interface ProcessingRecord extends FactoryRecord {
  /** The server-computed cells this row renders, including its block grouping key. */
  row: ProcessingTableRow;
}

interface ProcessingTableGroup {
  id: string;
  label: string;
  records: ProcessingRecord[];
}

function processingRecord(row: ProcessingTableRow): ProcessingRecord {
  return {
    date: row.startedAt.slice(0, 10),
    id: row.id,
    material: row.colourName,
    operation: {
      id: row.id,
      lines: [],
      selectedIds: row.selectedCodes,
      values: { machine: row.machineName, stage: row.stage, started: row.startedAt },
    },
    party: row.stage,
    quantity: String(row.selectedCodes.length),
    related: row.selectedCodes.join(", "),
    row,
    // What the row's actions, phone-list line and details sheet read: a processing entry is
    // editable by both roles and its context line is the stage, so neither needs the provider's
    // record set. The preview belongs to this entry, whichever block group paints the row.
    rowData: {
      capabilities: { canDelete: row.canDelete, canEdit: true },
      detailPreview: processingPreview(row),
      summary: {
        kind: "text",
        text: row.stage
          ? `Stage ${getProcessingStageNumber(row.stage)} of ${PROCESSING_STAGES.length} · ${row.stage}`
          : "",
      },
      target: { id: row.processingId, version: row.version },
    },
  };
}

/**
 * `getProcessingTableGroups(…, "block")` over the page, fed by each row's own distinct block
 * codes: a row whose slabs belong to two blocks appears in both groups, and groups follow the
 * order their first row mentions them.
 */
function blockGroups(records: ProcessingRecord[]): ProcessingTableGroup[] {
  const groups = new Map<string, ProcessingTableGroup>();
  for (const record of records) {
    const keys = record.row.blockCodes.length > 0 ? record.row.blockCodes : ["Unknown block"];
    for (const key of keys) {
      const group = groups.get(key) ?? { id: key, label: key, records: [] };
      group.records.push(record);
      groups.set(key, group);
    }
  }
  return [...groups.values()];
}

function processingParams(filters: TableFilters, q: string): ProcessingTableParams {
  return {
    facets: {
      colour: filters.facets?.colour ?? [],
      consumable: filters.facets?.consumable ?? [],
      hasScrap: filters.facets?.hasScrap ?? [],
      machine: filters.facets?.machine ?? [],
      quarry: filters.facets?.quarry ?? [],
      stage: filters.facets?.stage ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    to: filters.to || null,
  };
}

/** The facet values the filter sheet lists, from the server's unfiltered option set. */
function processingFacetValues(options: ProcessingFilterOptions | undefined) {
  return {
    colour: options?.colours ?? [],
    consumable: options?.consumables ?? [],
    hasScrap: options?.hasScrap ?? [],
    machine: options?.machines ?? [],
    quarry: options?.quarries ?? [],
    stage: options?.stages ?? [],
  };
}

/** The first read failure, in table-first order. */
function processingErrorText(
  loading: boolean,
  tableError: unknown,
  optionsError: unknown
): string | null {
  if (loading) return null;
  if (tableError) return errorMessage(tableError, "Processing entries could not be loaded.");
  if (optionsError) return errorMessage(optionsError, "Processing filters could not be loaded.");
  return null;
}

/** One operation column's cell, in the label the header shows. */
function processingCellValue(label: string, row: ProcessingTableRow): string {
  if (label === "Good slabs") return String(row.goodCount);
  if (label === "Consumables") return row.consumables;
  if (label === "Processing cost") {
    return row.processingCost === null ? "—" : money(Number(row.processingCost), 2);
  }
  return "—";
}

interface ProcessingSummaryValueProps {
  label: string;
  row: ProcessingTableRow;
}

function ProcessingSummaryValue({ label, row }: ProcessingSummaryValueProps) {
  const value = processingCellValue(label, row);
  if (label === "Slab UINs") return <SlabReferenceList ids={row.selectedCodes} />;
  if (label === "Good slabs")
    return (
      <div className="flex flex-col items-end gap-1">
        <span className="inline-flex items-center gap-2 font-semibold">
          {value} good
          {Number(value) === 0 ? (
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-destructive" />
          ) : null}
        </span>
        {row.scrappedCount > 0 ? (
          <span className="text-muted-foreground text-xs">{row.scrappedCount} scrapped</span>
        ) : null}
      </div>
    );
  return (
    <span className="block truncate" title={value}>
      {value}
    </span>
  );
}

interface ProcessingBodyRowProps {
  actionRecord: FactoryRecord;
  columns: string[];
  group?: { label: string; rowSpan: number };
  onDelete: (record: FactoryRecord) => void;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  record: ProcessingRecord;
  role: AccessRole;
  selected: boolean;
  showStatus: boolean;
}

function ProcessingBodyRow({
  actionRecord,
  columns,
  group,
  onDelete,
  onEdit,
  onSelect,
  record,
  role,
  selected,
  showStatus,
}: ProcessingBodyRowProps) {
  return (
    <TableRow data-state={selected ? "selected" : undefined}>
      {group ? (
        <TableHead
          className="sticky left-0 z-10 w-7 min-w-7 bg-[color-mix(in_srgb,var(--muted)_35%,var(--card))] p-0 shadow-[inset_-1px_0_0_var(--border)]"
          rowSpan={group.rowSpan}
          scope="rowgroup"
        >
          <span className="sr-only">{formatFactoryCode(group.label)}</span>
          <span className="flex h-full w-full items-center justify-center overflow-hidden">
            <span
              aria-hidden="true"
              className="max-h-[calc(100%_-_12px)] rotate-180 overflow-hidden text-ellipsis whitespace-nowrap font-medium text-muted-foreground text-xs leading-4 [writing-mode:vertical-rl]"
            >
              {formatFactoryCode(group.label)}
            </span>
          </span>
        </TableHead>
      ) : null}
      <TableCell
        className={cn(
          "sticky left-0 z-10 min-w-36 bg-card pl-4 shadow-[1px_0_0_var(--border)] transition-colors",
          CELL_SPACING
        )}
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
      <TableCell className={CELL_SPACING}>{record.material}</TableCell>
      <TableCell className={CELL_SPACING}>
        <div className="flex flex-col gap-1">
          <span className="font-medium">{record.operation?.values.stage || record.party}</span>
          {record.operation?.values.machine ? (
            <span className="text-muted-foreground text-xs">{record.operation.values.machine}</span>
          ) : null}
        </div>
      </TableCell>
      {columns.map((label) => (
        <TableCell
          className={cn(
            "max-w-56 tabular-nums",
            isNumericRecordTableColumn(label) && "text-right",
            CELL_SPACING
          )}
          key={label}
        >
          <ProcessingSummaryValue label={label} row={record.row} />
        </TableCell>
      ))}
      {columns.length === 0 && (
        <TableCell className={cn("text-right tabular-nums", CELL_SPACING)}>
          {record.quantity}
        </TableCell>
      )}
      <TableCell className={cn("w-36 min-w-36 max-w-36 whitespace-nowrap", CELL_SPACING)}>
        <span
          className="text-muted-foreground tabular-nums"
          title={formatFactoryRecordDateFull("processing", record)}
        >
          {formatFactoryRecordDate("processing", record)}
        </span>
      </TableCell>
      {showStatus ? (
        <TableCell className={CELL_SPACING}>
          <RecordStatusBadge section="processing" status={record.status} />
        </TableCell>
      ) : null}
      <TableCell className={cn("pr-4", CELL_SPACING)}>
        <RecordRowActions
          onDelete={onDelete}
          onEdit={onEdit}
          onSelect={onSelect}
          record={actionRecord}
          role={role}
          section="processing"
        />
      </TableCell>
    </TableRow>
  );
}

interface ProcessingTableProps extends Omit<RecordTableInput, "section"> {
  onDelete: (record: FactoryRecord) => void;
}

export function ProcessingTable(props: ProcessingTableProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const config = RECORD_SECTION_CONFIG.processing;
  const optionsQuery = useProcessingFilterOptions(userId);
  const tableQuery = useProcessingTable(
    userId,
    processingParams(props.filters, props.filters.search.trim())
  );
  const tableLoading = isTableLoading(tableQuery) || optionsQuery.isPending;
  const state = useServerTableState({
    config,
    facetValues: processingFacetValues(optionsQuery.data),
    filters: props.filters,
    isAdmin: role === "admin",
    onFiltersChange: props.onFiltersChange,
    section: "processing",
    total: tableQuery.data?.total ?? 0,
    totalReady: !(tableLoading || tableQuery.error || optionsQuery.error),
  });
  const rows = tableQuery.data?.rows ?? EMPTY_ROWS;
  const visible = useMemo(() => rows.map(processingRecord), [rows]);
  // Selecting a stage facet turns the block grouping off, exactly as the client table did.
  const groupingByBlock = !props.filters.facets?.stage?.length;
  const groups = useMemo(
    () => (groupingByBlock ? blockGroups(visible) : [{ id: "all", label: "", records: visible }]),
    [groupingByBlock, visible]
  );
  const loading = tableQuery.isPending || optionsQuery.isPending;
  const operationColumns = getSectionColumns(role, "processing");
  const processingColumns = operationColumns.filter((label) => label !== "Scrapped slabs");
  const columnCount = (operationColumns.length ? operationColumns.length + 6 : 7) - 1;
  const skeletonColumns =
    3 +
    (processingColumns.length || 1) +
    1 +
    Number(config.statuses.length > 0) +
    1 +
    Number(groupingByBlock);

  const recordById = useMemo(
    () => new Map(visible.map((record) => [record.id, record])),
    [visible]
  );
  const readRecord = useCallback(
    (element: HTMLElement) => recordById.get(element.dataset.record ?? ""),
    [recordById]
  );
  const handleSelect = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const record = readRecord(event.currentTarget);
      if (record) props.onSelect(record);
    },
    [props.onSelect, readRecord]
  );
  const handleEdit = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const record = readRecord(event.currentTarget);
      if (record) props.onEdit(record);
    },
    [props.onEdit, readRecord]
  );

  const refetchTable = tableQuery.refetch;
  const refetchOptions = optionsQuery.refetch;
  const retry = useCallback(async () => {
    await Promise.all([refetchTable(), refetchOptions()]);
  }, [refetchOptions, refetchTable]);

  const errorText = processingErrorText(tableLoading, tableQuery.error, optionsQuery.error);
  const input: RecordTableControlsInput = {
    embedded: props.embedded,
    listLoading: tableLoading,
    loadError: errorText,
    loading,
    onNewBlock: props.onNewBlock,
    onRetry: retry,
    onScrap: props.onScrap,
    onSelect: props.onSelect,
    pendingCount: props.pendingCount,
    section: "processing",
    selectedId: props.selectedId,
  };

  return (
    <section
      aria-labelledby="records-heading"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <RecordTableControls
        columnControlsTargetId="processing-table-column-controls"
        groups={groups}
        input={input}
        table={{ ...state, handleSelect, visible }}
      />
      <div
        className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto"
        id="records"
      >
        <Table
          className={groupingByBlock ? "erp-grouped-record-table" : undefined}
          columnControlsTargetId="processing-table-column-controls"
          customizableColumns
          defaultHiddenColumns={RECORD_TABLE_DEFAULT_HIDDEN.processing}
          tableId="processing-table"
        >
          <TableCaption className="sr-only">{config.label} records</TableCaption>
          <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
            <TableRow>
              {groupingByBlock && (
                <TableHead
                  className="sticky left-0 z-30 w-7 min-w-7 bg-muted p-0 shadow-[inset_-1px_0_0_var(--border)]"
                  data-column-role="group"
                >
                  <span className="sr-only">Block group</span>
                </TableHead>
              )}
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
              {processingColumns.map((label) => (
                <TableHead
                  className={isNumericRecordTableColumn(label) ? "min-w-32 text-right" : "min-w-32"}
                  data-column-id={label}
                  key={label}
                >
                  <span className="font-semibold text-xs">
                    {RECORD_TABLE_COLUMN_LABELS[label] ?? label}
                  </span>
                </TableHead>
              ))}
              {processingColumns.length === 0 && (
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
            label="Loading processing entries"
            loading={tableLoading}
            onRetry={retry}
            skeletonColumns={skeletonColumns}
          >
            {groups.map((group) => (
              <TableBody
                className={groupingByBlock ? "erp-record-table-group" : undefined}
                key={group.id}
              >
                {group.records.map((record, index) => (
                  <ProcessingBodyRow
                    actionRecord={recordById.get(record.id) ?? record}
                    columns={processingColumns}
                    group={
                      groupingByBlock && index === 0
                        ? { label: group.label, rowSpan: group.records.length }
                        : undefined
                    }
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
            ))}
            {visible.length === 0 && (
              <TableBody>
                <TableRow>
                  <TableCell
                    colSpan={
                      columnCount +
                      Number(groupingByBlock) -
                      Number(operationColumns.includes("Scrapped slabs"))
                    }
                  >
                    <RecordEmptyState
                      hasRecords={(tableQuery.data?.total ?? 0) > 0 || state.hasActiveFilters}
                      onClearFilters={state.clearFilters}
                      section="processing"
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
            onJumpToPage={state.jumpToPage}
            onNextPage={state.nextPage}
            onPageSizeChange={state.changePageSize}
            onPreviousPage={state.previousPage}
            page={state.page}
            pageJumpKey={`processing:${props.filters.search}:${state.status}:${groupingByBlock}`}
            pageSize={state.pageSize}
            pages={state.pages}
            recordCount={state.recordCount}
            start={state.start}
            visibleCount={visible.length}
          />
        ) : null}
      </div>
    </section>
  );
}
