"use client";

import { type ReactNode, type RefObject, useCallback, useMemo } from "react";
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { DaybookDoneAction } from "@/components/workspaces/daybook/daybook-done-action";
import { DaybookFeedToolbar } from "@/components/workspaces/daybook/daybook-feed-toolbar";
import { DaybookLoadMore, DaybookRetry } from "@/components/workspaces/daybook/daybook-load-more";
import { DaybookTimeline } from "@/components/workspaces/daybook/daybook-timeline";
import { factoryDayKey } from "@/lib/daybook/factory-time";
import { EMPTY_DAYBOOK_FEED_FILTERS, hasDaybookFeedFilters } from "@/lib/daybook/feed-filters";
import { groupEntriesByDay } from "@/lib/daybook/group-entries";
import type {
  DaybookAttentionCounts,
  DaybookEntry,
  DaybookFeedFilters,
  DaybookFilterOptions,
} from "@/types/daybook";

/** The pending feed's load state, as the workspace reads it from the query. */
export interface DaybookFeedStatus {
  hasOlder: boolean;
  isError: boolean;
  isFetchingOlder: boolean;
  isPending: boolean;
  loadOlder: () => void;
  retry: () => void;
}

interface DaybookFeedProps {
  activeEntryId: string | null;
  /** Administrator only: the attention counts. */
  counts: DaybookAttentionCounts | undefined;
  filters: DaybookFeedFilters;
  isAdmin: boolean;
  onChangeFilters: (filters: DaybookFeedFilters) => void;
  /** Administrator only: the compact Done on each pending entry. */
  onMarkDone?: (entry: DaybookEntry) => void;
  onOpenEntry: (entry: DaybookEntry) => void;
  options: DaybookFilterOptions | undefined;
  pendingDoneIds: ReadonlySet<string>;
  /** The loaded entries, in the order the feed shows them. */
  rows: readonly DaybookEntry[];
  searchRef: RefObject<HTMLInputElement | null>;
  status: DaybookFeedStatus;
}

/**
 * The pending entries, grouped by factory day, with the search and filters above them. The toolbar
 * stays mounted through loads, so the search keeps its focus while results change.
 */
export function DaybookFeed({
  activeEntryId,
  counts,
  filters,
  isAdmin,
  onChangeFilters,
  onMarkDone,
  onOpenEntry,
  options,
  pendingDoneIds,
  rows,
  searchRef,
  status,
}: DaybookFeedProps) {
  const groups = useMemo(() => groupEntriesByDay(rows, factoryDayKey()), [rows]);
  const hasFilters = hasDaybookFeedFilters(filters);
  const clearFilters = useCallback(
    () => onChangeFilters(EMPTY_DAYBOOK_FEED_FILTERS),
    [onChangeFilters]
  );
  const renderAction = useMemo(
    () =>
      isAdmin && onMarkDone
        ? (entry: DaybookEntry) => (
            <DaybookDoneAction
              entry={entry}
              onMarkDone={onMarkDone}
              pending={pendingDoneIds.has(entry.id)}
            />
          )
        : undefined,
    [isAdmin, onMarkDone, pendingDoneIds]
  );

  const retry = <DaybookRetry message="Could not load entries." onRetry={status.retry} />;

  let body: ReactNode;
  if (status.isPending) {
    body = (
      <div aria-busy="true" className="flex min-h-48 items-center justify-center">
        <Spinner aria-label="Loading entries" className="text-muted-foreground" />
      </div>
    );
  } else if (rows.length === 0) {
    if (status.isError) {
      body = retry;
    } else if (hasFilters) {
      body = (
        <RecordEmptyState
          copy={{ title: "No entries yet" }}
          hasRecords
          onClearFilters={clearFilters}
        />
      );
    } else {
      body = (
        <Empty className="border bg-card">
          <EmptyHeader>
            <EmptyTitle>{isAdmin ? "Nothing to review." : "No entries yet."}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      );
    }
  } else {
    body = (
      <>
        <DaybookTimeline
          activeEntryId={activeEntryId}
          groups={groups}
          isAdmin={isAdmin}
          onOpenEntry={onOpenEntry}
          renderAction={renderAction}
        />
        <DaybookLoadMore
          errorMessage="Could not load entries."
          hasMore={status.hasOlder}
          isError={status.isError}
          isFetching={status.isFetchingOlder}
          loadingLabel="Loading entries"
          onLoadMore={status.loadOlder}
          onRetry={status.retry}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <DaybookFeedToolbar
        counts={counts}
        filters={filters}
        isAdmin={isAdmin}
        onChange={onChangeFilters}
        options={options}
        searchRef={searchRef}
      />
      {body}
    </div>
  );
}
