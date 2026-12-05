"use client";

import { PlusIcon, RecycleIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { RecordSearchForm } from "@/components/forms/record-search-form";
import { useRole } from "@/components/providers/role-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { LoadingAction } from "@/components/shared/loading-action";
import { RecordFiltersSheet } from "@/components/sheets/record-filters-sheet";
import { FormDraftWorkspaceNotice } from "@/components/shell/form-draft-workspace";
import { PendingStageBadge } from "@/components/shell/pending-stage-badge";
import { AppliedRecordFilters } from "@/components/tables/shared/applied-record-filters";
import { MobileRecordList } from "@/components/tables/shared/mobile-record-list";
import { MobileRecordSkeleton } from "@/components/tables/shared/mobile-record-skeleton";
import { MobileTablePagination } from "@/components/tables/shared/table-pagination";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PRODUCTION_LOG_TITLES } from "@/constants/production-reports";
import { RECORD_SEARCH_HELP } from "@/constants/search-help";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { isBookingSection, type RecordSection } from "@/lib/factory/record-sections";
import { canCreateRecord, getSectionActionLabel } from "@/lib/shell/access";
import { cn } from "@/lib/utils";
import type {
  RecordTableControlsConfig,
  RecordTableControlsInput,
  RecordTableControlsState,
  RecordTableGroup,
} from "@/types/record-table";
import { pluralize } from "@/utils/pluralize";

interface RecordTableControlsProps {
  columnControlsTargetId?: string;
  groups?: RecordTableGroup[];
  /** Paints the table heading, stage badge and create actions; false leaves just the controls. */
  heading?: boolean;
  input?: RecordTableControlsInput;
  /** Paints the phone list with its own summary, loading and error states. */
  mobile?: boolean;
  /** The phone list for a table that is not a record section; it replaces the section's own list. */
  mobileBody?: ReactNode;
  /** The module's search help, for a table that is not a record section. */
  searchHelpKey?: RecordSection | "scrap-history";
  summary?: ReactNode;
  table: RecordTableControlsState;
}

interface RecordTableActionsProps {
  loading: boolean;
  onCreate?: () => void;
  onScrap?: () => void;
  section?: RecordSection;
}

/** The section's create action, plus "Record scrap" for the sections that record scrap. */
function RecordTableActions({ loading, onCreate, onScrap, section }: RecordTableActionsProps) {
  const { role } = useRole();
  if (section === undefined || onCreate === undefined) return null;
  if (isBookingSection(section) || !canCreateRecord(role, section)) return null;
  const label = getSectionActionLabel(role, section);
  return (
    <div className="erp-record-actions flex flex-wrap items-center gap-2">
      <LoadingAction
        aria-label={label}
        className="erp-new-record-action md:order-last"
        data-section={section}
        loading={loading}
        onClick={onCreate}
      >
        <PlusIcon data-icon="inline-start" />
        <span className="erp-new-record-label">{label}</span>
      </LoadingAction>
      {onScrap !== undefined && ["processing", "lots"].includes(section) && (
        <LoadingAction
          className="erp-secondary-record-action"
          loading={loading}
          onClick={onScrap}
          variant="outline"
        >
          <RecycleIcon data-icon="inline-start" />
          Record scrap
        </LoadingAction>
      )}
    </div>
  );
}

interface RecordTableHeadingProps {
  config: RecordTableControlsConfig;
  embedded?: boolean;
  loading: boolean;
  onNewBlock?: () => void;
  onScrap?: () => void;
  pendingCount?: number;
  section?: RecordSection;
}

/** The page heading with its stage badge and create actions; embedded tables keep the title only. */
function RecordTableHeading({
  config,
  embedded,
  loading,
  onNewBlock,
  onScrap,
  pendingCount,
  section,
}: RecordTableHeadingProps) {
  if (embedded === true) {
    const title =
      (section === undefined ? undefined : PRODUCTION_LOG_TITLES[section]) ?? config.label;
    return (
      <h2
        className={cn("font-heading font-semibold text-lg", section === "sawing" && "md:sr-only")}
        id="records-heading"
      >
        {title}
      </h2>
    );
  }
  return (
    <>
      <div className="erp-records-heading flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div className="sr-only flex flex-col gap-2 md:not-sr-only">
          <div className="flex items-center gap-3">
            <h1 className="font-heading font-semibold text-3xl tracking-tight" id="records-heading">
              {config.label}
            </h1>
            <div className="erp-desktop-only">
              {loading ? (
                <Skeleton aria-hidden="true" className="h-5 w-7" />
              ) : (
                section !== undefined && (
                  <PendingStageBadge count={pendingCount ?? 0} section={section} />
                )
              )}
            </div>
          </div>
        </div>
        <RecordTableActions
          loading={loading}
          onCreate={onNewBlock}
          onScrap={onScrap}
          section={section}
        />
      </div>
      <FormDraftWorkspaceNotice />
    </>
  );
}

const noop = () => undefined;

interface RecordMobileAreaProps {
  groups?: RecordTableGroup[];
  label: string;
  loadError: string | null;
  loading: boolean;
  mobileBody?: ReactNode;
  mobileListProps?: ComponentProps<typeof MobileRecordList>;
  onClearFilters: () => void;
  onNextPage: () => void;
  onPreviousPage: () => void;
  onRetry?: () => void;
  page: number;
  pages: number;
  recordCount: number;
  showClearFilters: boolean;
  start: number;
  visibleCount: number;
}

/** The phone list, which keeps the toolbar painted while its records load. */
function RecordMobileArea({
  groups,
  label,
  loadError,
  loading,
  mobileBody,
  mobileListProps,
  onClearFilters,
  onNextPage,
  onPreviousPage,
  onRetry,
  page,
  pages,
  recordCount,
  showClearFilters,
  start,
  visibleCount,
}: RecordMobileAreaProps) {
  let summary: ReactNode = null;
  if (loading) {
    summary = <Skeleton aria-hidden="true" className="h-4 w-28" />;
  } else if (!loadError) {
    summary = (
      <p aria-live="polite">
        {recordCount === 0
          ? "0 records"
          : `${start + 1}–${start + visibleCount} of ${pluralize(recordCount, "record")}`}
      </p>
    );
  }
  let body: ReactNode;
  if (loading) {
    body = <MobileRecordSkeleton label={label} />;
  } else if (loadError && onRetry) {
    body = (
      <div className="erp-mobile-only erp-mobile-records">
        <DataAreaError message={loadError} onRetry={onRetry} />
      </div>
    );
  } else if (mobileBody !== undefined) {
    body = mobileBody;
  } else if (mobileListProps === undefined) {
    body = null;
  } else if (groups && groups.length > 0) {
    body = (
      <div className="erp-mobile-only">
        <div className="flex flex-col gap-5">
          {groups.map((group) => (
            <section className="flex flex-col gap-2" key={group.id}>
              <h3 className="font-semibold">{formatFactoryCode(group.label)}</h3>
              <MobileRecordList {...mobileListProps} page={1} pages={1} records={group.records} />
            </section>
          ))}
        </div>
        <MobileTablePagination
          onNextPage={onNextPage}
          onPreviousPage={onPreviousPage}
          page={page}
          pages={pages}
        />
      </div>
    );
  } else {
    body = <MobileRecordList {...mobileListProps} />;
  }
  return (
    <>
      <div className="erp-mobile-only erp-mobile-list-summary">
        {summary}
        {showClearFilters ? (
          <Button onClick={onClearFilters} size="sm" variant="ghost">
            Clear filters
          </Button>
        ) : null}
      </div>
      {body}
    </>
  );
}

/** The phone list's props for a record section; a table outside the sections has no section list. */
function sectionMobileListProps(
  section: RecordSection | undefined,
  table: RecordTableControlsState,
  input: RecordTableControlsInput
): ComponentProps<typeof MobileRecordList> | undefined {
  if (section === undefined) return undefined;
  return {
    focusedPurchaseId: table.focusedPurchaseId ?? null,
    hasActiveFilters: table.hasActiveFilters,
    // The page's total covers an unfiltered list; with a filter on, the table already knows
    // the section holds records, so an empty page reads as no match rather than no records.
    hasRecords: table.recordCount > 0 || table.hasActiveFilters,
    onClearFilters: table.clearFilters,
    onDispatch: input.onDispatch,
    onNextPage: table.nextPage,
    onPreviousPage: table.previousPage,
    onPurchaseToggle: table.togglePurchaseFocus ?? noop,
    onSelect: table.handleSelect ?? noop,
    page: table.page,
    pages: table.pages,
    purchaseGroups: table.purchaseGroups,
    records: table.visible ?? [],
    section,
    selectedId: input.selectedId ?? null,
  };
}

/**
 * The heading, search, filter sheet, applied-filter chips and phone list of a record table,
 * shared by the whole-list tables and the tables that read one page at a time.
 */
export function RecordTableControls({
  columnControlsTargetId,
  groups,
  heading = true,
  input = {},
  mobile = true,
  mobileBody,
  searchHelpKey,
  summary,
  table,
}: RecordTableControlsProps) {
  const {
    activeFilterCount,
    changeFilters,
    clearFilters,
    config,
    facetDefinitions,
    filters,
    handleSearch,
    hasActiveFilters,
    nextPage,
    page,
    pages,
    previousPage,
    recordCount,
    start,
    statusItems,
  } = table;
  const { section } = input;
  const visible = table.visible ?? [];
  const loadError = input.loadError ?? null;
  const loading = input.loading === true;
  const mobileLoading = input.listLoading ?? loading;
  const statusEnabled = (config.statuses?.length ?? 0) > 0;
  const dimensions = section === "lots" || section === "slabs";
  const helpSection = searchHelpKey ?? section;
  const searchHelp = helpSection === undefined ? undefined : RECORD_SEARCH_HELP[helpSection];
  const mobileListProps = sectionMobileListProps(section, table, input);
  return (
    <>
      {heading ? (
        <RecordTableHeading
          config={config}
          embedded={input.embedded}
          loading={loading}
          onNewBlock={input.onNewBlock}
          onScrap={input.onScrap}
          pendingCount={input.pendingCount}
          section={section}
        />
      ) : null}
      {summary}
      <div className="erp-record-controls flex shrink-0 flex-wrap items-center gap-2">
        <RecordSearchForm
          help={searchHelp}
          label={config.label}
          onSearch={handleSearch}
          value={filters.search}
        />
        <RecordFiltersSheet
          activeFilterCount={activeFilterCount}
          dateLabel={config.dateLabel}
          definitions={facetDefinitions}
          dimensions={dimensions}
          filters={filters}
          onApply={changeFilters}
          statusFilter={
            statusEnabled
              ? {
                  defaultValue: "all",
                  items: statusItems,
                  label: "Status",
                }
              : undefined
          }
          title={config.label}
        />
        {columnControlsTargetId ? (
          <div className="erp-desktop-only ml-auto" id={columnControlsTargetId} />
        ) : null}
      </div>
      <AppliedRecordFilters
        dateLabel={config.dateLabel}
        definitions={facetDefinitions}
        dimensions={dimensions}
        filters={filters}
        onChange={changeFilters}
        statusItems={statusEnabled ? statusItems : undefined}
      />
      {mobile && (section !== undefined || mobileBody !== undefined) ? (
        <RecordMobileArea
          groups={groups}
          label={`Loading ${config.label.toLowerCase()}`}
          loadError={loadError}
          loading={mobileLoading}
          mobileBody={mobileBody}
          mobileListProps={mobileListProps}
          onClearFilters={clearFilters}
          onNextPage={nextPage}
          onPreviousPage={previousPage}
          onRetry={input.onRetry}
          page={page}
          pages={pages}
          recordCount={recordCount}
          showClearFilters={hasActiveFilters}
          start={start}
          visibleCount={table.visibleCount ?? visible.length}
        />
      ) : null}
    </>
  );
}
