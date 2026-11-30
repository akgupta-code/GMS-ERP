"use client";

import { LockKeyholeIcon, PlusIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { RecordSearchForm } from "@/components/forms/record-search-form";
import { DeleteMasterDialog } from "@/components/modals/delete-master-dialog";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { LoadingAction } from "@/components/shared/loading-action";
import { MasterRecordSheet } from "@/components/sheets/master-record-sheet";
import { MasterTable } from "@/components/tables/master-table";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { toast } from "@/components/ui/toast";
import { MASTER_SEARCH_HELP } from "@/constants/search-help";
import { useRecordFilters } from "@/hooks/use-record-filters";
import { useServerTablePaging } from "@/hooks/use-server-table-paging";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import {
  type MasterCategory,
  type MasterRecord,
  masterConfig,
  masterRecordLabel,
} from "@/lib/masters/master-data";
import type { TableFilters } from "@/types/record-table";
import { errorMessage } from "@/utils/error-message";
import { pluralize } from "@/utils/pluralize";
import { isTableLoading } from "@/utils/record-table";
import { type TableSort, toggleTableSort } from "@/utils/table-sort";

/** One page of a master table, its rows already in the shape the shared master UI edits. */
export interface MasterTableRead {
  data: { rows: MasterRecord[]; total: number } | undefined;
  error: unknown;
  isPending: boolean;
  isPlaceholderData: boolean;
  refetch: () => Promise<unknown>;
}

/**
 * The paged read for one master category. It owns its sortable columns and the request shape,
 * so the shared view only sees rows, the settled total and the read's state.
 */
export type UseMasterTableRead = (
  userId: string,
  filters: TableFilters,
  sort: TableSort | null
) => MasterTableRead;

interface PagedMasterCategoryViewProps {
  category: MasterCategory;
  records: FactoryRecords;
  useTable: UseMasterTableRead;
}

/**
 * A master category over its paged server read. Search is submitted (Search or Enter) and
 * travels in the URL with the page; a sort is a column the database orders by. Categories still
 * reading their whole list keep `MasterCategoryView`.
 */
export function PagedMasterCategoryView({
  category,
  records,
  useTable,
}: PagedMasterCategoryViewProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const source = useMasterData();
  const { data } = source;
  const [filters, setFilters] = useRecordFilters();
  const [sort, setSort] = useState<TableSort | null>(null);
  const [editor, setEditor] = useState<{ record?: MasterRecord } | null>(null);
  const [deleting, setDeleting] = useState<MasterRecord | null>(null);
  const config = masterConfig[category];
  const searchHelp = MASTER_SEARCH_HELP[category];
  const { search } = filters;
  const tableQuery = useTable(userId, filters, sort);
  const loading = isTableLoading(tableQuery);
  const loadError =
    tableQuery.error === null
      ? null
      : errorMessage(tableQuery.error, `${config.label} could not be loaded.`);
  const total = tableQuery.data?.total ?? 0;
  const paging = useServerTablePaging({
    filters,
    onFiltersChange: setFilters,
    total,
    totalReady: !(loading || loadError !== null),
  });
  const rows = tableQuery.data?.rows;
  const visible = useMemo(() => rows ?? [], [rows]);
  const recordRange =
    total === 0
      ? "0 records"
      : `${paging.start + 1}–${paging.start + visible.length} of ${pluralize(total, "record")}`;
  const edit = useCallback((record: MasterRecord) => setEditor({ record }), []);
  const save = useCallback(() => {
    if (role !== "admin") {
      return;
    }
    toast.add({ title: `${config.label} updated`, type: "success" });
    setEditor(null);
  }, [config.label, role]);
  const remove = useCallback(async () => {
    if (!deleting || role !== "admin") {
      return;
    }
    const record = deleting;
    setDeleting(null);
    const error = await source.deleteRecord(category, record);
    toast.add({
      title: error ?? `${masterRecordLabel(category, record, data)} deleted`,
      type: error ? "error" : "success",
    });
  }, [category, data, deleting, role, source]);
  const addRecord = useCallback(() => setEditor({}), []);
  const searchFor = useCallback(
    (value: string) => {
      setFilters((current) => ({ ...current, page: 1, search: value }));
    },
    [setFilters]
  );
  const clearSearch = useCallback(() => {
    setFilters((current) => ({ ...current, page: 1, search: "" }));
  }, [setFilters]);
  const toggleSort = useCallback(
    (key: string) => {
      setSort((current) => toggleTableSort(current, key));
      setFilters((current) => ({ ...current, page: 1 }));
    },
    [setFilters]
  );
  const retry = useCallback(() => {
    tableQuery.refetch().catch(() => undefined);
  }, [tableQuery.refetch]);
  const changeEditorOpen = useCallback((open: boolean) => {
    if (!open) {
      setEditor(null);
    }
  }, []);
  const changeDeleteOpen = useCallback((open: boolean) => {
    if (!open) {
      setDeleting(null);
    }
  }, []);
  if (role !== "admin") {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <LockKeyholeIcon />
          </EmptyMedia>
          <EmptyTitle>Admin access required</EmptyTitle>
          <EmptyDescription>
            Master data is maintained by admins. Use the factory sections to create operational
            entries.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <section
      aria-label={`${config.label} master data`}
      className="erp-records-section flex min-h-0 min-w-0 flex-col gap-5 md:flex-1"
    >
      <div className="erp-records-heading flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div className="sr-only flex flex-col gap-2 md:not-sr-only">
          <h1 className="font-heading font-semibold text-3xl tracking-tight">{config.label}</h1>
        </div>
        <LoadingAction
          aria-label={`Add ${config.singular}`}
          className="erp-new-record-action"
          disabled={loadError !== null}
          loading={tableQuery.isPending}
          onClick={addRecord}
        >
          <PlusIcon data-icon="inline-start" />
          <span className="erp-new-record-label">Add {config.singular}</span>
        </LoadingAction>
      </div>
      <div className="flex min-h-0 min-w-0 flex-col gap-5 md:flex-1">
        <div className="erp-record-controls flex shrink-0 flex-wrap items-center gap-2">
          <RecordSearchForm
            help={searchHelp}
            label={config.label}
            onSearch={searchFor}
            value={search}
          />
        </div>
        {loading || loadError ? null : (
          <div className="erp-mobile-only erp-mobile-list-summary">
            <p aria-live="polite">{recordRange}</p>
            {Boolean(search) && (
              <Button onClick={clearSearch} size="sm" variant="ghost">
                Clear filters
              </Button>
            )}
          </div>
        )}
        <MasterTable
          category={category}
          data={data}
          loadError={loadError}
          loading={loading}
          onDelete={setDeleting}
          onEdit={edit}
          onJumpToPage={paging.jumpToPage}
          onNextPage={paging.nextPage}
          onPageSizeChange={paging.changePageSize}
          onPreviousPage={paging.previousPage}
          onRetry={retry}
          onToggleSort={toggleSort}
          page={paging.page}
          pageSize={paging.pageSize}
          pages={paging.pages}
          query={search}
          recordCount={total}
          records={records}
          search={search}
          sort={sort}
          start={paging.start}
          visible={visible}
        />
      </div>
      <MasterRecordSheet
        category={category}
        onOpenChange={changeEditorOpen}
        onSave={save}
        open={editor !== null}
        record={editor?.record}
        records={records}
      />
      <DeleteMasterDialog
        label={deleting ? masterRecordLabel(category, deleting, data) : "record"}
        onDelete={remove}
        onOpenChange={changeDeleteOpen}
        open={deleting !== null}
      />
    </section>
  );
}
