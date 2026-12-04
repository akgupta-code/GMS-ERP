"use client";

import { type ReactNode, type RefObject, useCallback, useMemo } from "react";
import { LoadingAction } from "@/components/shared/loading-action";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { DaybookDoneAction } from "@/components/workspaces/daybook/daybook-done-action";
import { DaybookFeedToolbar } from "@/components/workspaces/daybook/daybook-feed-toolbar";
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

const SKELETON_KEYS = ["first", "second", "third"] as const;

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

  const retry = (
    <div className="flex flex-col items-center gap-3">
      <p className="text-destructive text-sm" role="alert">
        Could not load entries.
      </p>
      <Button onClick={status.retry} size="sm" variant="outline">
        Try again
      </Button>
    </div>
  );

  let body: ReactNode;
  if (status.isPending) {
    body = (
      <div aria-busy="true" className="flex flex-col gap-3">
        {SKELETON_KEYS.map((key) => (
          <Skeleton className="h-28 w-full" key={key} />
        ))}
      </div>
    );
  } else if (rows.length === 0) {
    if (status.isError) {
      body = retry;
    } else if (hasFilters) {
      body = (
        <Empty className="border bg-card">
          <EmptyHeader>
            <EmptyTitle>No entries match these filters.</EmptyTitle>
          </EmptyHeader>
          <Button onClick={clearFilters} size="sm" variant="outline">
            Clear filters
          </Button>
        </Empty>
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
        {status.isError ? retry : null}
        {status.hasOlder ? (
          <div className="flex justify-center">
            <LoadingAction
              loading={status.isFetchingOlder}
              onClick={status.loadOlder}
              size="sm"
              variant="outline"
            >
              Load older
            </LoadingAction>
          </div>
        ) : null}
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
