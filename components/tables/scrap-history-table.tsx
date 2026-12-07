"use client";

import { MoreHorizontalIcon, Trash2Icon } from "lucide-react";
import { useCallback } from "react";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { useRole } from "@/components/providers/role-provider";
import { SlabReferenceList } from "@/components/shared/slab-reference-list";
import {
  ScrapHistoryMobileList,
  scrapEntryArea,
  scrapEntryStages,
} from "@/components/tables/scrap-history-mobile-list";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { RecordTableBody } from "@/components/tables/shared/record-table-body";
import { RecordTableControls } from "@/components/tables/shared/record-table-controls";
import { SortableTableHead } from "@/components/tables/shared/sortable-table-head";
import { TablePagination } from "@/components/tables/shared/table-pagination";
import { TraceRowMenuItem } from "@/components/tables/shared/trace-row-menu-item";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableBody, TableCaption, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useRecordFilters } from "@/hooks/use-record-filters";
import { useServerTableState } from "@/hooks/use-server-table-state";
import { useSessionTableSort } from "@/hooks/use-session-table-sort";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import { decimal } from "@/lib/factory/factory-operations";
import { canDeleteRecord } from "@/lib/shell/access";
import { useDeleteScrap } from "@/queries/scrap/use-delete-scrap";
import {
  costNotRecoveredByScrap,
  useScrapCostNotRecovered,
} from "@/queries/scrap/use-scrap-cost-not-recovered";
import { useScrapFilterOptions } from "@/queries/scrap/use-scrap-filter-options";
import { useScrapHistory } from "@/queries/scrap/use-scrap-history";
import type { RecordTableControlsConfig, TableFilters } from "@/types/record-table";
import type {
  ScrapEntry,
  ScrapFilterOptions,
  ScrapHistoryParams,
  ScrapSortDirection,
} from "@/types/scrap";
import { errorMessage } from "@/utils/error-message";
import { formatCompactDisplayDateTime, formatDisplayDateTime } from "@/utils/format-date";
import { formatCost } from "@/utils/format-money";
import { isTableLoading } from "@/utils/record-table";
import { type TableSort, toggleTableSort } from "@/utils/table-sort";

const SECTION = "scrap-history";
const SORT_IDS = ["recorded", "area"] as const;
const CONFIG: RecordTableControlsConfig = {
  dateLabel: "Scrap recorded on",
  label: "Scrap history",
};

function scrapSort(sort: TableSort | null): {
  dir: ScrapSortDirection | null;
  key: ScrapHistoryParams["sort"];
} {
  if (!sort) {
    return { dir: null, key: null };
  }
  const dir: ScrapSortDirection = sort.direction === "ascending" ? "asc" : "desc";
  if (sort.id === "recorded" || sort.id === "area") {
    return { dir, key: sort.id };
  }
  return { dir: null, key: null };
}

function sortDirection(sort: TableSort | null, id: string) {
  return sort?.id === id ? sort.direction : undefined;
}

function historyParams(
  filters: TableFilters,
  q: string,
  sort: ReturnType<typeof scrapSort>
): ScrapHistoryParams {
  return {
    dir: sort.dir,
    facets: {
      colour: filters.facets?.colour ?? [],
      quarry: filters.facets?.quarry ?? [],
      recordedBy: filters.facets?.recordedBy ?? [],
      stage: filters.facets?.stage ?? [],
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
function historyFacetValues(options: ScrapFilterOptions | undefined) {
  return {
    colour: options?.colours ?? [],
    quarry: options?.quarries ?? [],
    recordedBy: options?.recordedBy ?? [],
    stage: options?.stages ?? [],
  };
}

/** What the delete flow carries: the entry's id and the scrap number the row shows. */
interface ScrapDeleteTarget {
  id: string;
  number: number;
}

interface ScrapRowActionsProps {
  entry: ScrapEntry;
  onDelete: (entry: ScrapEntry) => void;
}

function ScrapRowActions({ entry, onDelete }: ScrapRowActionsProps) {
  const removeEntry = useCallback(() => onDelete(entry), [entry, onDelete]);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button aria-label={`Actions for SCR-${entry.number}`} size="icon-sm" variant="ghost" />
        }
      >
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <TraceRowMenuItem code={`SCR-${entry.number}`} kind="scrap" />
          <DropdownMenuItem onClick={removeEntry} variant="destructive">
            <Trash2Icon aria-hidden="true" />
            Delete record
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface ScrapHistoryTableProps {
  /** The signed-in member the API read addresses. */
  userId: string;
}

export function ScrapHistoryTable({ userId }: ScrapHistoryTableProps) {
  const [filters, setFilters] = useRecordFilters({ section: SECTION });
  const [sort, setSort] = useSessionTableSort("scrap-history-table", SORT_IDS);
  const { role } = useRole();
  const showActions = canDeleteRecord(role);
  const isAdmin = role === "admin";
  const deleteScrap = useDeleteScrap(userId);
  const removeEntry = useCallback(
    (target: ScrapDeleteTarget) =>
      deleteScrap.mutateAsync({ number: target.number, scrapId: target.id }),
    [deleteScrap]
  );
  const { dialog, request } = useRecordDelete<ScrapDeleteTarget>({
    referenceOf: (target) => `SCR-${target.number}`,
    remove: removeEntry,
  });
  const requestDelete = useCallback(
    (entry: ScrapEntry) => request({ id: entry.scrapId, number: entry.number }),
    [request]
  );
  const columnCount = (showActions ? 5 : 4) + (isAdmin ? 1 : 0);
  const optionsQuery = useScrapFilterOptions(userId);
  const history = useScrapHistory(
    userId,
    historyParams(filters, filters.search.trim(), scrapSort(sort))
  );
  const tableLoading = isTableLoading(history) || optionsQuery.isPending;
  const table = useServerTableState({
    config: CONFIG,
    facetValues: historyFacetValues(optionsQuery.data),
    filters,
    onFiltersChange: setFilters,
    section: SECTION,
    total: history.data?.total ?? 0,
    totalReady: !(tableLoading || history.error || optionsQuery.error),
  });
  const entries = history.data?.entries ?? [];
  const lossQuery = useScrapCostNotRecovered(
    userId,
    { processingNumbers: [], scrapIds: entries.map((entry) => entry.scrapId), slabCodes: [] },
    isAdmin
  );
  const lossByScrap = costNotRecoveredByScrap(lossQuery.data?.losses);
  const notRecoveredOf = (entry: ScrapEntry) => lossByScrap.get(entry.scrapId) ?? 0;
  const notRecoveredText = (entry: ScrapEntry) => {
    const lost = notRecoveredOf(entry);
    return lost > 0 ? formatCost(lost) : "—";
  };
  const loading = history.isPending || optionsQuery.isPending;
  const refetchHistory = history.refetch;
  const refetchOptions = optionsQuery.refetch;
  const retry = useCallback(async () => {
    await Promise.all([refetchHistory(), refetchOptions()]);
  }, [refetchHistory, refetchOptions]);
  const toggleSort = useCallback(
    (key: string) => {
      setSort((current) => toggleTableSort(current, key));
      setFilters((current) => ({ ...current, page: 1 }));
    },
    [setFilters, setSort]
  );
  const readError = history.error ?? optionsQuery.error;
  const errorText = readError
    ? errorMessage(readError, "Scrap entries could not be loaded.")
    : null;
  const renderActions = showActions
    ? (entry: ScrapEntry) =>
        entry.canDelete ? <ScrapRowActions entry={entry} onDelete={requestDelete} /> : null
    : undefined;
  const mobileBody = (
    <ScrapHistoryMobileList
      entries={entries}
      hasActiveFilters={table.hasActiveFilters}
      notRecoveredOf={isAdmin ? notRecoveredOf : undefined}
      onClearFilters={table.clearFilters}
      onNextPage={table.nextPage}
      onPreviousPage={table.previousPage}
      page={table.page}
      pages={table.pages}
      renderActions={renderActions}
    />
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <DeleteRecordDialog
        error={dialog.error}
        onConfirm={dialog.onConfirm}
        onOpenChange={dialog.onOpenChange}
        open={dialog.open}
        pending={dialog.pending}
        reference={dialog.reference}
      />
      <RecordTableControls
        columnControlsTargetId="scrap-history-table-column-controls"
        heading={false}
        input={{ listLoading: tableLoading, loadError: errorText, onRetry: retry }}
        mobileBody={mobileBody}
        searchHelpKey={SECTION}
        table={{ ...table, visibleCount: entries.length }}
      />
      <div className="erp-desktop-only erp-embedded-table flex min-h-0 min-w-0 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto">
        <Table
          columnControlsTargetId="scrap-history-table-column-controls"
          customizableColumns
          tableId="scrap-history-table"
        >
          <TableCaption className="sr-only">Recorded scrap history</TableCaption>
          <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
            <TableRow>
              <SortableTableHead
                className="min-w-40 pl-4"
                data-column-id="Reference / recorded"
                data-column-label="Reference / recorded"
                direction={sortDirection(sort, "recorded")}
                label="Reference / recorded"
                onSort={toggleSort}
                sortKey="recorded"
              />
              <TableHead className="min-w-48">
                <span className="font-semibold text-xs">Slabs / stage</span>
              </TableHead>
              <SortableTableHead
                className="min-w-32"
                data-column-id="Area (sq. ft.)"
                data-column-label="Area (sq. ft.)"
                direction={sortDirection(sort, "area")}
                label="Area (sq. ft.)"
                onSort={toggleSort}
                sortKey="area"
              />
              {isAdmin ? (
                <TableHead className="min-w-40">
                  <span className="font-semibold text-xs">Cost not recovered</span>
                </TableHead>
              ) : null}
              <TableHead className="min-w-48 pr-4">
                <span className="font-semibold text-xs">Reason</span>
              </TableHead>
              {showActions ? (
                <TableHead className="w-12 pr-4">
                  <span className="sr-only">Actions</span>
                </TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <RecordTableBody
            columnCount={columnCount}
            error={errorText}
            label="Loading scrap history"
            loading={tableLoading}
            onRetry={retry}
            skeletonColumns={columnCount}
          >
            <TableBody>
              {entries.map((entry) => (
                <TableRow key={entry.scrapId}>
                  <TableCell className="pl-4">
                    <div className="flex flex-col gap-1">
                      <time
                        className="font-medium tabular-nums"
                        dateTime={entry.createdAt}
                        title={formatDisplayDateTime(entry.createdAt)}
                      >
                        {formatCompactDisplayDateTime(entry.createdAt)}
                      </time>
                      <span className="text-muted-foreground text-xs">
                        {entry.createdByRole} · SCR-{entry.number}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="wrap-break-word max-w-64 whitespace-normal">
                    <p className="font-medium">{scrapEntryStages(entry)}</p>
                    {entry.processingCode ? (
                      <p className="text-muted-foreground text-xs">
                        Stopped at {entry.processingCode}
                      </p>
                    ) : null}
                    <SlabReferenceList ids={entry.items.map((item) => item.slabCode)} />
                  </TableCell>
                  <TableCell className="tabular-nums">{decimal(scrapEntryArea(entry))}</TableCell>
                  {isAdmin ? (
                    <TableCell className="tabular-nums">{notRecoveredText(entry)}</TableCell>
                  ) : null}
                  <TableCell className="wrap-break-word max-w-72 whitespace-normal pr-4">
                    {entry.reason}
                  </TableCell>
                  {showActions ? (
                    <TableCell className="pr-4 text-right">
                      {entry.canDelete ? (
                        <ScrapRowActions entry={entry} onDelete={requestDelete} />
                      ) : null}
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
              {entries.length === 0 ? (
                <TableRow>
                  <TableCell
                    className="py-10 text-center text-muted-foreground"
                    colSpan={columnCount}
                  >
                    {table.hasActiveFilters
                      ? "No matching scrap history."
                      : "No scrap history recorded yet."}
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </RecordTableBody>
        </Table>
        {tableLoading || errorText === null ? (
          <TablePagination
            loading={loading}
            onJumpToPage={table.jumpToPage}
            onNextPage={table.nextPage}
            onPageSizeChange={table.changePageSize}
            onPreviousPage={table.previousPage}
            page={table.page}
            pageJumpKey="scrap-history"
            pageSize={table.pageSize}
            pages={table.pages}
            recordCount={table.recordCount}
            start={table.start}
            visibleCount={entries.length}
          />
        ) : null}
      </div>
    </div>
  );
}
