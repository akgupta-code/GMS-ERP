"use client";

import { type FormEvent, type MouseEvent, useCallback, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { PurchaseGroupStrip } from "@/components/tables/shared/purchase-group-strip";
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { RecordRowActions } from "@/components/tables/shared/record-row-actions";
import { RecordTableControls } from "@/components/tables/shared/record-table-controls";
import { SortableTableHead } from "@/components/tables/shared/sortable-table-head";
import { TableBodyError } from "@/components/tables/shared/table-body-error";
import { TableBodySkeleton } from "@/components/tables/shared/table-body-skeleton";
import { TablePagination } from "@/components/tables/shared/table-pagination";
import { Button } from "@/components/ui/button";
import { TableBody, TableCaption, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import { usePurchaseFocus } from "@/hooks/use-purchase-focus";
import { useServerTableState } from "@/hooks/use-server-table-state";
import { useSessionTableSort } from "@/hooks/use-session-table-sort";
import { blockPurchasePreview } from "@/lib/factory/block-purchase-detail-view";
import {
  DEFAULT_PAGE_SIZE,
  type FactoryRecord,
  formatFactoryRecordDate,
  formatFactoryRecordDateFull,
  parsePageNumber,
  type RecordStatus,
} from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import {
  decimal,
  money,
  numberValue,
  receivedDimensionsText,
  receivedVolumeText,
} from "@/lib/factory/factory-operations";
import {
  getPurchaseFocusState,
  getPurchaseGroupLabel,
  type PurchaseRecordGroup,
} from "@/lib/factory/purchase-record-groups";
import {
  type AccessRole,
  canDeleteRecord,
  canEditSection,
  getSectionColumns,
} from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import { useBlockPurchaseFilterOptions } from "@/queries/purchases/use-block-purchase-filter-options";
import { useBlockPurchaseTable } from "@/queries/purchases/use-block-purchase-table";
import type {
  BlockPurchaseFilterOptions,
  BlockPurchaseTableParams,
  BlockPurchaseTableRow,
} from "@/types/block-purchases";
import type { RecordRowMobileSummary } from "@/types/record-rows";
import type {
  RecordTableControlsInput,
  RecordTableInput,
  TableFilters,
} from "@/types/record-table";
import { errorMessage } from "@/utils/error-message";
import { isNumericRecordTableColumn, isTableLoading } from "@/utils/record-table";
import { type TableSort, toggleTableSort } from "@/utils/table-sort";

const CELL_SPACING = "py-2.5";
const EMPTY_ROWS: BlockPurchaseTableRow[] = [];
const SORT_IDS = ["id", "material", "party", "date", "status"] as const;

interface BlockPurchaseRecord extends FactoryRecord {
  /** The server-computed cells this row renders, including its purchase grouping. */
  row: BlockPurchaseTableRow;
}

/**
 * The phone list's summary line: the newest receipt's measurements, as `getReceivedBlockLine`
 * printed them. A block no receipt holds reads `Not measured`.
 */
function receivedSummaryText(row: BlockPurchaseTableRow): string {
  if (!row.received) return "Not measured";
  const line = { id: row.blockCode, values: row.received };
  return `${receivedDimensionsText(line)} · ${receivedVolumeText(line)}`;
}

function blockPurchaseRecord(row: BlockPurchaseTableRow, role: AccessRole): BlockPurchaseRecord {
  const values = {
    billedQuantity: row.billedQuantity ?? "",
    colour: row.colourName,
    marked: row.marked,
    ...(row.price === null ? {} : { price: row.price }),
    quarry: row.quarryName,
    unit: row.unit,
  };
  const meta =
    role === "admin"
      ? `${money(numberValue(values, "price"))}${values.unit === "CBM" ? " / m³" : " lump sum"}`
      : undefined;
  const summary: RecordRowMobileSummary = {
    kind: "text",
    ...(meta === undefined ? {} : { meta }),
    text: receivedSummaryText(row),
  };
  return {
    date: row.marked,
    id: row.blockCode,
    material: row.colourName,
    operation: {
      id: row.blockCode,
      lines: [],
      purchaseId: `PUR-${row.purchaseNumber}`,
      selectedIds: [],
      values,
    },
    party: row.quarryName,
    quantity:
      row.unit === "CBM" && row.billedQuantity !== null
        ? decimal(Number(row.billedQuantity), 3)
        : "—",
    related: row.unit,
    row,
    rowData: {
      capabilities: {
        canDelete: canDeleteRecord(role) && row.canDelete,
        canEdit: canEditSection(role, "blocks"),
      },
      detailPreview: blockPurchasePreview(row),
      summary,
      target: { id: row.purchaseId, version: row.version },
    },
    status: row.status as RecordStatus,
  };
}

interface BlockPurchaseGroup extends Omit<PurchaseRecordGroup, "records"> {
  records: BlockPurchaseRecord[];
}

/**
 * The page's records as purchase groups, in the order the server returned them. A group's
 * `totalCount` is its unfiltered block count, so a filtered page still reads "1 of 3 blocks shown".
 */
function blockPurchaseGroups(records: BlockPurchaseRecord[]): BlockPurchaseGroup[] {
  const groups = new Map<string, BlockPurchaseGroup>();
  for (const record of records) {
    const { groupKey, groupTotalCount, purchaseNumber } = record.row;
    const group = groups.get(groupKey) ?? {
      id: groupKey,
      purchaseId: `PUR-${purchaseNumber}`,
      records: [],
      totalCount: groupTotalCount,
    };
    group.records.push(record);
    groups.set(group.id, group);
  }
  return [...groups.values()];
}

function blockPurchaseParams(
  filters: TableFilters,
  q: string,
  sort: TableSort | null
): BlockPurchaseTableParams {
  let dir: "asc" | "desc" | null = null;
  if (sort) {
    dir = sort.direction === "ascending" ? "asc" : "desc";
  }
  return {
    dir,
    facets: {
      colour: filters.facets?.colour ?? [],
      quarry: filters.facets?.quarry ?? [],
      status: filters.status === "all" ? [] : [filters.status],
      unit: filters.facets?.unit ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    sort: sort?.id ?? null,
    to: filters.to || null,
  };
}

/** The facet values the filter sheet lists, from the server's unfiltered option set. */
function blockPurchaseFacetValues(options: BlockPurchaseFilterOptions | undefined) {
  return {
    colour: options?.colours ?? [],
    quarry: options?.quarries ?? [],
    unit: options?.units ?? [],
  };
}

/** The first read failure, in table-first order. */
function blockPurchaseErrorText(
  loading: boolean,
  tableError: unknown,
  optionsError: unknown
): string | null {
  if (loading) return null;
  if (tableError) return errorMessage(tableError, "Block purchases could not be loaded.");
  if (optionsError)
    return errorMessage(optionsError, "Block purchase filters could not be loaded.");
  return null;
}

/** One operation column's cell, in the label the header shows. Prices are admin-only. */
function blockPurchaseCellValue(label: string, row: BlockPurchaseTableRow): string {
  if (label === "Unit") return row.unit;
  if (label === "Price / unit") {
    if (row.price === null) return "—";
    return `${money(Number(row.price))} / ${row.unit === "CBM" ? "m³" : "block"}`;
  }
  if (label === "Purchase cost") {
    return row.purchaseCost === null ? "—" : money(Number(row.purchaseCost));
  }
  return "—";
}

interface BlockPurchaseTableProps extends Omit<RecordTableInput, "section"> {
  onDelete: (record: FactoryRecord) => void;
}

interface BlockPurchaseBodyRowProps {
  columns: string[];
  focusedPurchaseId: string | null;
  group: BlockPurchaseGroup;
  isFirst: boolean;
  onDelete: (record: FactoryRecord) => void;
  onEdit: (event: MouseEvent<HTMLElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  record: BlockPurchaseRecord;
  role: AccessRole;
  selected: boolean;
  togglePurchaseFocus: (event: MouseEvent<HTMLButtonElement>) => void;
}

function BlockPurchaseBodyRow({
  columns,
  focusedPurchaseId,
  group,
  isFirst,
  onDelete,
  onEdit,
  onSelect,
  record,
  role,
  selected,
  togglePurchaseFocus,
}: BlockPurchaseBodyRowProps) {
  const { row } = record;
  return (
    <TableRow data-state={selected ? "selected" : undefined}>
      {isFirst ? (
        <TableHead
          className="sticky left-0 z-10 w-7 min-w-7 bg-[color-mix(in_srgb,var(--muted)_35%,var(--card))] p-0 shadow-[inset_-1px_0_0_var(--border)]"
          rowSpan={group.records.length}
          scope="rowgroup"
        >
          <PurchaseGroupStrip
            group={group}
            isActive={focusedPurchaseId === group.id}
            onToggle={togglePurchaseFocus}
          />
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
        <span className="text-muted-foreground">{record.party}</span>
      </TableCell>
      {columns.map((label) => {
        const value = blockPurchaseCellValue(label, row);
        return (
          <TableCell
            className={cn(
              "max-w-56 tabular-nums",
              isNumericRecordTableColumn(label) && "text-right",
              CELL_SPACING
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
        <TableCell className={cn("text-right tabular-nums", CELL_SPACING)}>
          {record.quantity}
        </TableCell>
      )}
      <TableCell className={cn("w-36 min-w-36 max-w-36 whitespace-nowrap", CELL_SPACING)}>
        <span
          className="text-muted-foreground tabular-nums"
          title={formatFactoryRecordDateFull("blocks", record)}
        >
          {formatFactoryRecordDate("blocks", record)}
        </span>
      </TableCell>
      <TableCell className={CELL_SPACING}>
        <RecordStatusBadge section="blocks" status={record.status} />
      </TableCell>
      <TableCell
        className={cn(
          "sticky right-0 z-10 bg-card pr-4 shadow-[-1px_0_0_var(--border)] transition-colors",
          CELL_SPACING
        )}
        data-pinned="right"
      >
        <RecordRowActions
          onDelete={onDelete}
          onEdit={onEdit}
          onSelect={onSelect}
          record={record}
          role={role}
          section="blocks"
        />
      </TableCell>
    </TableRow>
  );
}

interface BlockPurchaseTableBodyProps {
  columnCount: number;
  errorText: string | null;
  focusedPurchaseId: string | null;
  groups: BlockPurchaseGroup[];
  handleEdit: (event: MouseEvent<HTMLElement>) => void;
  handleSelect: (event: MouseEvent<HTMLElement>) => void;
  hasRecords: boolean;
  loading: boolean;
  onClearFilters: () => void;
  onDelete: (record: FactoryRecord) => void;
  onRetry: () => void;
  operationColumns: string[];
  role: AccessRole;
  selectedId: string | null;
  skeletonColumns: number;
  togglePurchaseFocus: (event: MouseEvent<HTMLButtonElement>) => void;
  visibleCount: number;
}

/** The body's three states — loading, the read's own failure, and the page's purchase groups. */
function BlockPurchaseTableBody({
  columnCount,
  errorText,
  focusedPurchaseId,
  groups,
  handleEdit,
  handleSelect,
  hasRecords,
  loading,
  onClearFilters,
  onDelete,
  onRetry,
  operationColumns,
  role,
  selectedId,
  skeletonColumns,
  togglePurchaseFocus,
  visibleCount,
}: BlockPurchaseTableBodyProps) {
  if (loading) {
    return (
      <TableBodySkeleton
        columns={skeletonColumns}
        label="Loading block purchases"
        leadingCells={1}
      />
    );
  }
  if (errorText !== null) {
    return <TableBodyError colSpan={columnCount + 1} message={errorText} onRetry={onRetry} />;
  }
  return (
    <>
      {groups.map((group) => (
        <TableBody
          aria-label={getPurchaseGroupLabel(group)}
          className="erp-purchase-table-group"
          data-purchase-focus={getPurchaseFocusState(group.id, focusedPurchaseId)}
          key={group.id}
        >
          {group.records.map((record, index) => (
            <BlockPurchaseBodyRow
              columns={operationColumns}
              focusedPurchaseId={focusedPurchaseId}
              group={group}
              isFirst={index === 0}
              key={record.id}
              onDelete={onDelete}
              onEdit={handleEdit}
              onSelect={handleSelect}
              record={record}
              role={role}
              selected={selectedId === record.id}
              togglePurchaseFocus={togglePurchaseFocus}
            />
          ))}
        </TableBody>
      ))}
      {visibleCount === 0 && (
        <TableBody>
          <TableRow>
            <TableCell colSpan={columnCount}>
              <RecordEmptyState
                hasRecords={hasRecords}
                onClearFilters={onClearFilters}
                section="blocks"
              />
            </TableCell>
          </TableRow>
        </TableBody>
      )}
    </>
  );
}

export function BlockPurchaseTable(props: BlockPurchaseTableProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const config = RECORD_SECTION_CONFIG.blocks;
  const [sort, setSort] = useSessionTableSort("block-purchase-table", SORT_IDS);
  const optionsQuery = useBlockPurchaseFilterOptions(userId);
  const tableQuery = useBlockPurchaseTable(
    userId,
    blockPurchaseParams(props.filters, props.filters.search.trim(), sort)
  );
  const tableLoading = isTableLoading(tableQuery) || optionsQuery.isPending;
  const state = useServerTableState({
    config,
    facetValues: blockPurchaseFacetValues(optionsQuery.data),
    filters: props.filters,
    isAdmin: role === "admin",
    onFiltersChange: props.onFiltersChange,
    pageCount: tableQuery.data?.pageCount,
    section: "blocks",
    total: tableQuery.data?.total ?? 0,
    totalReady: !(tableLoading || tableQuery.error || optionsQuery.error),
  });
  const rows = tableQuery.data?.rows ?? EMPTY_ROWS;
  const visible = useMemo(() => rows.map((row) => blockPurchaseRecord(row, role)), [rows, role]);
  const groups = useMemo(() => blockPurchaseGroups(visible), [visible]);
  const loading = tableQuery.isPending || optionsQuery.isPending;
  const operationColumns = getSectionColumns(role, "blocks").filter(
    (label) =>
      label !== "Purchase batch" &&
      label !== "Actual received volume" &&
      label !== "Billed quantity"
  );
  const columnCount = operationColumns.length ? operationColumns.length + 6 : 7;
  const skeletonColumns = 3 + (operationColumns.length || 1) + 3;

  // The server packs whole purchase groups, so its page count and row offset replace the
  // controls' total ÷ page-size arithmetic.
  const page = tableQuery.data?.page ?? state.page;
  const pages = tableQuery.data?.pageCount ?? state.pages;
  const start = tableQuery.data?.pageStart ?? state.start;
  const recordCount = tableQuery.data?.total ?? state.recordCount;

  const focusScope = JSON.stringify([
    page,
    state.pageSize,
    props.filters.search,
    state.status,
    props.filters.facets,
    props.filters.from,
    props.filters.to,
    sort?.id,
    sort?.direction,
    groups.map((group) => group.id),
  ]);
  const { clearPurchaseFocus, focusedPurchaseId, togglePurchaseFocus } =
    usePurchaseFocus(focusScope);

  const { changeFilters } = state;
  const previousPage = useCallback(
    () => changeFilters({ ...props.filters, page: Math.max(1, page - 1) }),
    [changeFilters, page, props.filters]
  );
  const nextPage = useCallback(
    () => changeFilters({ ...props.filters, page: Math.min(pages, page + 1) }),
    [changeFilters, page, pages, props.filters]
  );
  const jumpToPage = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const value = parsePageNumber(new FormData(event.currentTarget).get("page"), pages);
      if (value !== null) {
        changeFilters({ ...props.filters, page: value });
      }
    },
    [changeFilters, pages, props.filters]
  );
  const toggleSort = useCallback(
    (id: string) => {
      setSort((current) => toggleTableSort(current, id));
      clearPurchaseFocus();
      changeFilters({ ...props.filters, page: 1 });
    },
    [changeFilters, clearPurchaseFocus, props.filters, setSort]
  );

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

  const errorText = blockPurchaseErrorText(tableLoading, tableQuery.error, optionsQuery.error);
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
    section: "blocks",
    selectedId: props.selectedId,
  };

  return (
    <section
      aria-labelledby="records-heading"
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <RecordTableControls
        columnControlsTargetId="block-purchase-table-column-controls"
        input={input}
        table={{
          ...state,
          focusedPurchaseId,
          handleSelect,
          nextPage,
          page,
          pages,
          previousPage,
          purchaseGroups: groups,
          recordCount,
          start,
          togglePurchaseFocus,
          visible,
        }}
      />
      <div
        className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto"
        id="records"
      >
        <Table
          className="erp-purchase-table"
          columnControlsTargetId="block-purchase-table-column-controls"
          customizableColumns
          tableId="block-purchase-table"
        >
          <TableCaption className="sr-only">{config.label} records</TableCaption>
          <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
            <TableRow>
              <TableHead
                className="sticky left-0 z-30 w-7 min-w-7 bg-muted p-0 shadow-[inset_-1px_0_0_var(--border)]"
                data-column-role="group"
              >
                <span className="sr-only">Purchase</span>
              </TableHead>
              <SortableTableHead
                className="sticky left-0 z-30 w-36 min-w-36 bg-muted pl-4 shadow-[1px_0_0_var(--border)]"
                data-column-id={config.idLabel}
                data-column-label={config.idLabel}
                data-pinned="left"
                direction={sort?.id === "id" ? sort.direction : undefined}
                label={config.idLabel}
                onSort={toggleSort}
                sortKey="id"
              />
              <SortableTableHead
                className="min-w-36"
                data-column-id="Colour"
                data-column-label="Colour"
                direction={sort?.id === "material" ? sort.direction : undefined}
                label="Colour"
                onSort={toggleSort}
                sortKey="material"
              />
              <SortableTableHead
                className="min-w-40"
                data-column-id={config.partyLabel}
                data-column-label={config.partyLabel}
                direction={sort?.id === "party" ? sort.direction : undefined}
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
                direction={sort?.id === "date" ? sort.direction : undefined}
                label={config.dateLabel}
                onSort={toggleSort}
                sortKey="date"
              />
              <SortableTableHead
                className="w-28"
                data-column-id="Status"
                data-column-label="Status"
                direction={sort?.id === "status" ? sort.direction : undefined}
                label="Status"
                onSort={toggleSort}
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
          <BlockPurchaseTableBody
            columnCount={columnCount}
            errorText={errorText}
            focusedPurchaseId={focusedPurchaseId}
            groups={groups}
            handleEdit={handleEdit}
            handleSelect={handleSelect}
            hasRecords={recordCount > 0 || state.hasActiveFilters}
            loading={tableLoading}
            onClearFilters={state.clearFilters}
            onDelete={props.onDelete}
            onRetry={retry}
            operationColumns={operationColumns}
            role={role}
            selectedId={props.selectedId}
            skeletonColumns={skeletonColumns}
            togglePurchaseFocus={togglePurchaseFocus}
            visibleCount={visible.length}
          />
        </Table>
        {errorText === null ? (
          <TablePagination
            loading={loading}
            onJumpToPage={jumpToPage}
            onNextPage={nextPage}
            onPageSizeChange={state.changePageSize}
            onPreviousPage={previousPage}
            page={page}
            pageJumpKey={`blocks:${props.filters.search}:${state.status}`}
            pageSize={state.pageSize}
            pages={pages}
            recordCount={recordCount}
            start={start}
            visibleCount={visible.length}
          />
        ) : null}
      </div>
    </section>
  );
}
