"use client";

import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DaybookReopenProvider } from "@/components/providers/daybook-reopen-provider";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import {
  type DaybookEntryNavigation,
  DaybookEntrySheet,
} from "@/components/sheets/daybook-entry-sheet";
import { DaybookQuickAddSheet } from "@/components/sheets/daybook-quick-add-sheet";
import { PendingStageBadge } from "@/components/shell/pending-stage-badge";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DaybookFeed, type DaybookFeedStatus } from "@/components/workspaces/daybook/daybook-feed";
import { DAYBOOK_HISTORY_PATH } from "@/constants/daybook";
import { rowAfter, useDaybookEntryStepper } from "@/hooks/use-daybook-entry-stepper";
import {
  clearDaybookEntryUrl,
  type DaybookEntryTarget,
  knownDaybookEntryCode,
  useDaybookEntryParam,
  withDaybookEntry,
} from "@/hooks/use-daybook-entry-url";
import { useDaybookFeedFilters } from "@/hooks/use-daybook-filter-params";
import { useDaybookKeyboardNavigation } from "@/hooks/use-daybook-keyboard-navigation";
import { useDaybookQuickDone } from "@/hooks/use-daybook-quick-done";
import { useIsMobile } from "@/hooks/use-mobile";
import { replacePageUrl, useMobileBackNavigation } from "@/hooks/use-mobile-back-navigation";
import { useWorkspaceEntry } from "@/hooks/use-workspace-entry";
import { useWorkspaceReturn } from "@/hooks/use-workspace-navigation";
import type { DaybookEntryReference } from "@/lib/daybook/entry-reference";
import type { WorkspaceReturn } from "@/lib/workspace-return";
import { useDaybookAttentionCounts } from "@/queries/daybook/use-daybook-attention-counts";
import { useDaybookFeed } from "@/queries/daybook/use-daybook-feed";
import { useDaybookFilterOptions } from "@/queries/daybook/use-daybook-filter-options";
import { useStageCounts } from "@/queries/stage-counts/use-stage-counts";
import type { DaybookEntry, DaybookFeedFilters, DaybookHistoryRow } from "@/types/daybook";

const NO_OP = () => undefined;

interface DaybookActionsProps {
  isAdmin: boolean;
  onNewEntry: () => void;
}

/** New entry and History (administrators). Floating on phones, inline in the heading on desktop. */
function DaybookActions({ isAdmin, onNewEntry }: DaybookActionsProps) {
  return (
    <div className="erp-record-actions flex flex-wrap items-center gap-2">
      <Button
        aria-label="New entry"
        className="erp-new-record-action md:order-last"
        onClick={onNewEntry}
      >
        <PlusIcon data-icon="inline-start" />
        <span className="erp-new-record-label">New entry</span>
      </Button>
      {isAdmin ? (
        <Button
          className="erp-secondary-record-action"
          nativeButton={false}
          render={<Link href={DAYBOOK_HISTORY_PATH} />}
          variant="outline"
        >
          History
        </Button>
      ) : null}
    </div>
  );
}

interface OpenEntry {
  /** The `DBK-n` code, or `null` for an id-only address the page does not know the code of. */
  code: string | null;
  id: string;
  /** The reference names no entry this member can see: the sheet shows that it was removed. */
  missing?: boolean;
  /** The row the entry was opened from. A notification's deep link has none. */
  preview?: DaybookEntry | DaybookHistoryRow;
  /** Changes on every open, so the sheet's body starts from a clean state each time. */
  session: number;
  /** The address with this entry's `entry=` parameter; a phone's sheet history entry carries it. */
  url: string;
}

/**
 * The day book feed. `?action=new` opens quick add, and `from` names the page it returns to on Save
 * or Cancel; `?entry=<id>` opens an entry (notifications, reloads and shared links).
 */
export function DaybookWorkspace() {
  return (
    <DaybookReopenProvider>
      <DaybookWorkspaceContent />
    </DaybookReopenProvider>
  );
}

function DaybookWorkspaceContent() {
  const { role } = useRole();
  const isAdmin = role === "admin";
  const userId = useSessionUserId();
  const { dismiss, entry: pendingAction, returnTo: routeReturn } = useWorkspaceEntry();
  const leaveDaybook = useWorkspaceReturn();
  // The pending count is the admin's stage count; it is null for an employee, so no badge shows.
  const { data: stageCounts, isPending: countsPending } = useStageCounts(userId);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  // Set only by a quick add that an entry with `from` opened; a button's sheet closes as before.
  const [returnTo, setReturnTo] = useState<WorkspaceReturn | null>(null);
  const [entry, setEntry] = useState<OpenEntry | null>(null);
  const [entryOpen, setEntryOpen] = useState(false);
  const isMobile = useIsMobile();
  // The search and filters live in the URL, so a refresh or a shared link keeps them. The search reaches the query only once it is committed: by submit, or by clearing it.
  const [filters, setFilters] = useDaybookFeedFilters(isAdmin);
  const searchRef = useRef<HTMLInputElement>(null);
  const trimmedSearch = filters.search.trim();
  const feedFilters = useMemo<DaybookFeedFilters>(
    () => ({ ...filters, search: trimmedSearch }),
    [filters, trimmedSearch]
  );
  const feed = useDaybookFeed(userId, feedFilters);
  const { fetchNextPage, hasNextPage, isError, isFetchingNextPage, isPending, refetch } = feed;
  const rows = useMemo(() => feed.data?.pages.flatMap((page) => page.rows) ?? [], [feed.data]);
  const { data: filterOptions } = useDaybookFilterOptions(userId);
  const { data: attentionCounts } = useDaybookAttentionCounts(userId, isAdmin);
  // The entry the sheet shows, or the keyboard's highlight while the sheet is closed.
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);

  // A phone's open sheet pushes its history entry under this address, so the page's own address is
  // left alone there; a desktop has no sheet history and carries the parameter in the page address.
  // The address names the entry by its `DBK-n` code, or by its id while the page does not know the code.
  const showEntry = useCallback(
    (id: string, preview?: DaybookEntry | DaybookHistoryRow, code?: string | null) => {
      const knownCode = knownDaybookEntryCode(id, rows, preview?.code ?? code);
      const url = withDaybookEntry(window.location.href, knownCode ?? id);
      if (!isMobile) replacePageUrl(url);
      setActiveEntryId(id);
      setEntry((current) => ({
        code: knownCode,
        id,
        preview,
        session: (current?.session ?? 0) + 1,
        url,
      }));
      setEntryOpen(true);
    },
    [isMobile, rows]
  );
  const showMissing = useCallback((reference: string) => {
    setActiveEntryId(null);
    setEntry((current) => ({
      code: null,
      id: reference,
      missing: true,
      session: (current?.session ?? 0) + 1,
      url: withDaybookEntry(window.location.href, null),
    }));
    setEntryOpen(true);
  }, []);
  const openEntry = useCallback((row: DaybookEntry) => showEntry(row.id, row), [showEntry]);
  // Closing drops the entry from the address; on a phone the Back that closes the sheet already has.
  const handleEntryOpenChange = useCallback((open: boolean) => {
    setEntryOpen(open);
    if (!open) clearDaybookEntryUrl();
  }, []);
  const openQuickAdd = useCallback(() => setQuickAddOpen(true), []);

  // Moving to a row opens it when the sheet is open, and only highlights it otherwise.
  const selectEntry = useCallback(
    (row: DaybookEntry) => {
      if (entryOpen) showEntry(row.id, row);
      else setActiveEntryId(row.id);
    },
    [entryOpen, showEntry]
  );
  const loadOlder = useCallback(() => {
    fetchNextPage().catch(NO_OP);
  }, [fetchNextPage]);
  const retryFeed = useCallback(() => {
    refetch().catch(NO_OP);
  }, [refetch]);
  const pager = useMemo(
    () => ({
      hasNext: hasNextPage,
      hasPrevious: false,
      loadNext: loadOlder,
      loadPrevious: NO_OP,
    }),
    [hasNextPage, loadOlder]
  );
  const stepper = useDaybookEntryStepper({
    currentId: activeEntryId,
    open: selectEntry,
    pager,
    rows,
  });
  const { next: stepNext, previous: stepPrevious } = stepper;
  const moveEntry = useCallback(
    (direction: 1 | -1) => (direction > 0 ? stepNext() : stepPrevious()),
    [stepNext, stepPrevious]
  );
  // An open sheet with an unsaved note or an open edit form holds its place for J and K.
  const [entryLocked, setEntryLocked] = useState(false);
  const moveUnlessLocked = useCallback(
    (direction: 1 | -1) => {
      if (entryOpen && entryLocked) return;
      moveEntry(direction);
    },
    [entryLocked, entryOpen, moveEntry]
  );
  // The row after an entry, fetching the next page when the entry is the last one loaded. A Done
  // removes the entry from the feed, so this is read before the request.
  const successorOf = useCallback(
    async (entryId: string): Promise<DaybookEntry | null> => {
      if (!rows.some((row) => row.id === entryId)) return null;
      const loaded = rowAfter(rows, entryId);
      if (loaded || !hasNextPage) return loaded;
      const result = await fetchNextPage();
      return rowAfter(result.data?.pages.flatMap((page) => page.rows) ?? [], entryId);
    },
    [fetchNextPage, hasNextPage, rows]
  );
  // The sheet's Previous, Next and Done-and-next move through this list. A deep link is not in it.
  const navigation: DaybookEntryNavigation | undefined = stepper.inList
    ? {
        hasNext: stepper.hasNext,
        hasPrevious: stepper.hasPrevious,
        next: stepNext,
        open: selectEntry,
        previous: stepPrevious,
        successorOf,
      }
    : undefined;
  const { markEntryDone, pendingDoneIds } = useDaybookQuickDone(openEntry);
  const feedStatus: DaybookFeedStatus = {
    hasOlder: hasNextPage,
    isError,
    isFetchingOlder: isFetchingNextPage,
    isPending,
    loadOlder,
    retry: retryFeed,
  };

  useDaybookKeyboardNavigation({
    activeEntryId,
    enabled: !(isMobile || quickAddOpen),
    entries: rows,
    onMarkDone: isAdmin && !entryOpen ? markEntryDone : undefined,
    onMove: moveUnlessLocked,
    onOpen: openEntry,
    searchRef,
    sheetOpen: entryOpen,
  });

  useEffect(() => {
    if (pendingAction?.action !== "new") return;
    setReturnTo(routeReturn);
    setQuickAddOpen(true);
    dismiss();
  }, [dismiss, pendingAction, routeReturn]);

  const closeQuickAdd = useCallback(
    (nextOpen: boolean) => {
      setQuickAddOpen(nextOpen);
      if (nextOpen || returnTo === null) return;
      setReturnTo(null);
      leaveDaybook(returnTo);
    },
    [leaveDaybook, returnTo]
  );
  const backToOrigin = useCallback(() => closeQuickAdd(false), [closeQuickAdd]);
  useMobileBackNavigation(quickAddOpen && returnTo !== null, backToOrigin);

  const openReference = useCallback(
    (target: DaybookEntryTarget) => showEntry(target.id, target.row, target.code),
    [showEntry]
  );
  const findLoaded = useCallback(
    (reference: DaybookEntryReference) =>
      rows.find((row) =>
        reference.kind === "id" ? row.id === reference.id : row.entryNumber === reference.number
      ),
    [rows]
  );
  useDaybookEntryParam({
    findLoaded,
    onMissing: showMissing,
    onOpen: openReference,
    opened: entry,
    sheetOpen: entryOpen,
  });

  return (
    <>
      <WorkspaceContent>
        <section className="erp-daybook-workspace flex min-w-0 flex-col gap-6">
          <div className="erp-records-heading flex flex-wrap items-start justify-between gap-4">
            <div className="sr-only flex items-center gap-3 md:not-sr-only">
              <h1 className="font-heading font-semibold text-3xl tracking-tight">Day book</h1>
              <div className="erp-desktop-only">
                {countsPending ? (
                  <Skeleton aria-hidden="true" className="h-5 w-7" />
                ) : (
                  <PendingStageBadge count={stageCounts?.daybook_pending ?? 0} section="daybook" />
                )}
              </div>
            </div>
            <DaybookActions isAdmin={isAdmin} onNewEntry={openQuickAdd} />
          </div>
          <DaybookFeed
            activeEntryId={activeEntryId}
            counts={attentionCounts}
            filters={filters}
            isAdmin={isAdmin}
            onChangeFilters={setFilters}
            onMarkDone={isAdmin ? markEntryDone : undefined}
            onOpenEntry={openEntry}
            options={filterOptions}
            pendingDoneIds={pendingDoneIds}
            rows={rows}
            searchRef={searchRef}
            status={feedStatus}
          />
        </section>
      </WorkspaceContent>
      <DaybookQuickAddSheet onOpenChange={closeQuickAdd} open={quickAddOpen} />
      {entry ? (
        <DaybookEntrySheet
          entryId={entry.id}
          historyUrl={entry.url}
          navigation={navigation}
          onLockChange={setEntryLocked}
          onOpenChange={handleEntryOpenChange}
          onUnavailable={clearDaybookEntryUrl}
          open={entryOpen}
          preview={entry.preview}
          session={entry.session}
          unavailable={entry.missing}
        />
      ) : null}
    </>
  );
}
