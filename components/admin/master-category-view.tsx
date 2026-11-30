"use client";

import { LockKeyholeIcon, PlusIcon, SearchIcon } from "lucide-react";
import { type ChangeEvent, type FormEvent, useCallback, useLayoutEffect, useState } from "react";
import { DeleteMasterDialog } from "@/components/modals/delete-master-dialog";
import { useMasterData } from "@/components/providers/master-data-provider";
import { useRole } from "@/components/providers/role-provider";
import { LoadingAction } from "@/components/shared/loading-action";
import { MasterRecordSheet } from "@/components/sheets/master-record-sheet";
import { MasterTable } from "@/components/tables/master-table";
import { SearchHelpButton } from "@/components/tables/shared/search-help-button";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { toast } from "@/components/ui/toast";
import { MASTER_SEARCH_HELP } from "@/constants/search-help";
import { useRecordFilters } from "@/hooks/use-record-filters";
import { type PageSize, parsePageNumber } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { type CustomerSearchFields, matchesCustomerFields } from "@/lib/masters/customers";
import {
  type MasterCategory,
  type MasterData,
  type MasterField,
  type MasterRecord,
  masterConfig,
  masterFieldText,
  masterRecordLabel,
} from "@/lib/masters/master-data";
import { useTableSettingsStore } from "@/lib/stores/table-settings-store";
import { sortMasterRecords } from "@/utils/master-table-sort";
import { pluralize } from "@/utils/pluralize";
import { searchTerms } from "@/utils/search-terms";
import { type TableSort, toggleTableSort } from "@/utils/table-sort";

interface MasterCategoryViewProps {
  category: MasterCategory;
  records: FactoryRecords;
}

/** Every typed word must appear in one of the category's searchable field texts. */
function matchesMasterFields(
  fields: readonly MasterField[],
  record: MasterRecord,
  data: MasterData,
  query: string
): boolean {
  const text = fields
    .map((field) => masterFieldText(field, record, data))
    .join(" ")
    .toLocaleLowerCase();
  return searchTerms(query).every((term) => text.includes(term));
}

function customerSearchFields(record: MasterRecord): CustomerSearchFields {
  return {
    agencyName: record.values.agencyName,
    contacts: (record.contacts ?? []).map((contact) => ({
      name: contact.name,
      phones: contact.phones.map((phone) => phone.number),
    })),
    customerType: record.values.customerType,
    name: record.values.name,
  };
}

export function MasterCategoryView({ category, records }: MasterCategoryViewProps) {
  const { role } = useRole();
  const source = useMasterData();
  const { data } = source;
  const [filters, setFilters] = useRecordFilters();
  const setPageSize = useTableSettingsStore((state) => state.setPageSize);
  const [editor, setEditor] = useState<{ record?: MasterRecord } | null>(null);
  const [deleting, setDeleting] = useState<MasterRecord | null>(null);
  const [sort, setSort] = useState<TableSort | null>(null);
  const config = masterConfig[category];
  const searchHelp = MASTER_SEARCH_HELP[category];
  const { search, pageSize } = filters;
  const query = search.trim().toLowerCase();
  const rows = sortMasterRecords(
    data[category].filter((record) =>
      category === "customers"
        ? matchesCustomerFields(customerSearchFields(record), query)
        : matchesMasterFields(config.fields, record, data, query)
    ),
    sort,
    config.fields,
    data
  );
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(filters.page, pages);
  const start = (page - 1) * pageSize;
  const visible = rows.slice(start, start + pageSize);
  const recordRange =
    rows.length === 0
      ? "0 records"
      : `${start + 1}–${start + visible.length} of ${pluralize(rows.length, "record")}`;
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
  const changeSearch = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const nextSearch = event.target.value;
      setFilters((current) => ({ ...current, page: 1, search: nextSearch }));
    },
    [setFilters]
  );
  const clearSearch = useCallback(() => {
    setFilters((current) => ({ ...current, page: 1, search: "" }));
  }, [setFilters]);
  const changePageSize = useCallback(
    (nextPageSize: PageSize | null) => {
      if (nextPageSize !== null) {
        setPageSize(nextPageSize);
        setFilters((current) => ({ ...current, page: 1, pageSize: nextPageSize }));
      }
    },
    [setFilters, setPageSize]
  );
  const previousPage = useCallback(() => {
    setFilters((current) => ({ ...current, page: Math.max(1, page - 1) }));
  }, [page, setFilters]);
  const toggleSort = useCallback(
    (key: string) => {
      setSort((current) => toggleTableSort(current, key));
      setFilters((current) => ({ ...current, page: 1 }));
    },
    [setFilters]
  );
  const nextPage = useCallback(() => {
    setFilters((current) => ({ ...current, page: Math.min(pages, page + 1) }));
  }, [page, pages, setFilters]);
  const jumpToPage = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const requestedPage = parsePageNumber(new FormData(event.currentTarget).get("page"), pages);
      if (requestedPage !== null) {
        setFilters((current) => ({ ...current, page: requestedPage }));
      }
    },
    [pages, setFilters]
  );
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
  const isLoading = source.isLoading(category);
  const loadError = source.loadError(category);
  // A page past the records this read returned (a shared link, a deletion) drops back to the last
  // page rather than showing an empty slice; the layout effect corrects before that slice paints.
  useLayoutEffect(() => {
    if (role !== "admin" || isLoading || loadError || filters.page <= pages) return;
    setFilters((current) => ({ ...current, page: pages }));
  }, [filters.page, isLoading, loadError, pages, role, setFilters]);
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
          disabled={Boolean(loadError)}
          loading={isLoading}
          onClick={addRecord}
        >
          <PlusIcon data-icon="inline-start" />
          <span className="erp-new-record-label">Add {config.singular}</span>
        </LoadingAction>
      </div>
      <div className="flex min-h-0 min-w-0 flex-col gap-5 md:flex-1">
        <div className="erp-record-controls flex shrink-0 flex-wrap items-center gap-2">
          <InputGroup className="erp-record-search w-full sm:w-64">
            <InputGroupInput
              aria-label={`Search ${config.label.toLowerCase()}`}
              onChange={changeSearch}
              placeholder={
                category === "customers"
                  ? "Search buyers, contacts, phones…"
                  : `Search ${config.label.toLowerCase()}…`
              }
              value={search}
            />
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            {searchHelp === undefined ? null : <SearchHelpButton entry={searchHelp} />}
          </InputGroup>
        </div>
        {isLoading || loadError ? null : (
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
          loading={isLoading}
          onDelete={setDeleting}
          onEdit={edit}
          onJumpToPage={jumpToPage}
          onNextPage={nextPage}
          onPageSizeChange={changePageSize}
          onPreviousPage={previousPage}
          onToggleSort={toggleSort}
          page={page}
          pageSize={pageSize}
          pages={pages}
          query={query}
          recordCount={rows.length}
          records={records}
          search={search}
          sort={sort}
          start={start}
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
