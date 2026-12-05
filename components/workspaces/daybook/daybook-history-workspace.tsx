"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { DaybookClearHistoryDialog } from "@/components/modals/daybook-clear-history-dialog";
import {
  DaybookReopenProvider,
  useDaybookReopenConfirm,
} from "@/components/providers/daybook-reopen-provider";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import {
  type DaybookEntryNavigation,
  DaybookEntrySheet,
} from "@/components/sheets/daybook-entry-sheet";
import { WorkspaceContent } from "@/components/shell/workspace-content";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { DaybookReopenAction } from "@/components/workspaces/daybook/daybook-done-action";
import {
  type DaybookHistoryFilters,
  DaybookHistoryToolbar,
} from "@/components/workspaces/daybook/daybook-history-toolbar";
import { DaybookTimeline } from "@/components/workspaces/daybook/daybook-timeline";
import { DAYBOOK_HISTORY_DEFAULT_PAGE_SIZE, DAYBOOK_PATH } from "@/constants/daybook";
import { rowAfter, useDaybookEntryStepper } from "@/hooks/use-daybook-entry-stepper";
import {
  clearDaybookEntryUrl,
  useDaybookEntryParam,
  withDaybookEntry,
} from "@/hooks/use-daybook-entry-url";
import { useDaybookHistoryFilters } from "@/hooks/use-daybook-filter-params";
import { useIsMobile } from "@/hooks/use-mobile";
import { replacePageUrl } from "@/hooks/use-mobile-back-navigation";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { formatFactoryDateTime } from "@/lib/daybook/factory-time";
import { groupRowsByDay } from "@/lib/daybook/group-entries";
import { unknownSaveOutcome } from "@/lib/daybook/save-error";
import { useClearDaybookHistory } from "@/queries/daybook/use-clear-daybook-history";
import { useDaybookFilterOptions } from "@/queries/daybook/use-daybook-filter-options";
import { useDaybookFormContext } from "@/queries/daybook/use-daybook-form-context";
import { useDaybookHistory } from "@/queries/daybook/use-daybook-history";
import type { DaybookEntry, DaybookHistoryRow } from "@/types/daybook";

const ALL_TYPES = "all";
const ALL_AUTHORS = "all";

interface OpenEntry {
  id: string;
  /** The History row the entry was opened from. A notification's or a reload's link has none. */
  preview?: DaybookEntry;
  session: number;
  /** The address with this entry's `entry=` parameter; a phone's sheet history entry carries it. */
  url: string;
}

/** The administrator's History: done entries, newest done first, with a type and date filter. */
export function DaybookHistoryWorkspace() {
  const { role } = useRole();
  const router = useRouter();
  const isAdmin = role === "admin";

  useEffect(() => {
    if (!isAdmin) router.replace(DAYBOOK_PATH);
  }, [isAdmin, router]);

  // Read only by an administrator, so an employee never sends the History request.
  if (!isAdmin) return null;
  return (
    <DaybookReopenProvider>
      <DaybookHistoryContent />
    </DaybookReopenProvider>
  );
}

interface DaybookHistoryPagerProps {
  onNext: () => void;
  onPrevious: () => void;
  page: number;
  pageCount: number;
  /** Shown only once a page has loaded and it holds at least one result. */
  show: boolean;
}

/** Previous, the page number and Next. Absent when the filters match nothing. */
function DaybookHistoryPager({
  onNext,
  onPrevious,
  page,
  pageCount,
  show,
}: DaybookHistoryPagerProps) {
  if (!show) return null;
  return (
    <div className="flex items-center justify-center gap-3">
      <Button disabled={page <= 1} onClick={onPrevious} size="sm" variant="outline">
        Previous
      </Button>
      <span className="text-muted-foreground text-xs tabular-nums">
        Page {page} of {pageCount}
      </span>
      <Button disabled={page >= pageCount} onClick={onNext} size="sm" variant="outline">
        Next
      </Button>
    </div>
  );
}

/** Whether any History filter is set, so an empty page reads as no match rather than no history. */
function hasHistoryFilters(values: DaybookHistoryFilters): boolean {
  return (
    values.search !== "" ||
    values.typeKey !== ALL_TYPES ||
    values.authorId !== ALL_AUTHORS ||
    values.from !== "" ||
    values.to !== ""
  );
}

interface DaybookClearHistoryControlProps {
  /** Runs once History is cleared. */
  onCleared: () => void;
}

/**
 * Clear history: the header button, disabled while no done entry exists, and its confirmation. Clearing
 * deletes every done entry and its photos now; pending entries are kept.
 */
function DaybookClearHistoryControl({ onCleared }: DaybookClearHistoryControlProps) {
  const userId = useSessionUserId();
  const writeFailure = useWriteFailure();
  const clearHistory = useClearDaybookHistory(userId);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Whether any done entry exists is read from History without a filter.
  const allDone = useDaybookHistory(userId, {
    authorId: null,
    from: null,
    page: 1,
    pageSize: 1,
    search: "",
    to: null,
    typeKey: null,
  });
  const anyDone = (allDone.data?.total ?? 0) > 0;

  const openDialog = useCallback(() => {
    setError(null);
    setOpen(true);
  }, []);
  const onOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) setError(null);
  }, []);
  const confirm = useCallback(async () => {
    setError(null);
    try {
      await clearHistory.mutateAsync();
      setOpen(false);
      onCleared();
    } catch (cause) {
      const failure = await writeFailure(cause, unknownSaveOutcome, "daybookClearHistory");
      setError(failure.message);
    }
  }, [clearHistory, onCleared, writeFailure]);

  return (
    <>
      <Button
        className="ml-auto"
        disabled={!anyDone}
        onClick={openDialog}
        size="sm"
        variant="outline"
      >
        Clear history
      </Button>
      <DaybookClearHistoryDialog
        error={error}
        onConfirm={confirm}
        onOpenChange={onOpenChange}
        open={open}
        pending={clearHistory.isPending}
      />
    </>
  );
}

function DaybookHistoryContent() {
  const userId = useSessionUserId();
  const types = useDaybookFormContext(userId);
  const { pendingEntryId, requestReopen } = useDaybookReopenConfirm();
  // The search, filters and page live in the URL, so a refresh or a shared link keeps them.
  const [urlFilters, setUrlFilters] = useDaybookHistoryFilters();
  const { authorId, from, page, search, to, typeKey } = urlFilters;
  const [entry, setEntry] = useState<OpenEntry | null>(null);
  const [entryOpen, setEntryOpen] = useState(false);
  const isMobile = useIsMobile();
  const trimmedSearch = search.trim();
  const filterOptions = useDaybookFilterOptions(userId);
  const history = useDaybookHistory(userId, {
    authorId: authorId === ALL_AUTHORS ? null : authorId,
    from: from || null,
    page,
    pageSize: DAYBOOK_HISTORY_DEFAULT_PAGE_SIZE,
    search: trimmedSearch,
    to: to || null,
    typeKey: typeKey === ALL_TYPES ? null : typeKey,
  });
  const { isPlaceholderData, isSuccess, refetch } = history;
  const rows = history.data?.rows ?? [];
  const total = history.data?.total ?? 0;
  const pageCount = Math.max(1, page, Math.ceil(total / DAYBOOK_HISTORY_DEFAULT_PAGE_SIZE));
  const filtered = hasHistoryFilters({ authorId, from, search: trimmedSearch, to, typeKey });

  // A page past the end (a hand-edited link, or the last entry on it reopened) has no rows and no
  // pager, so History returns to the first page.
  useEffect(() => {
    if (page > 1 && isSuccess && !isPlaceholderData && rows.length === 0) {
      setUrlFilters((current) => (current.page > 1 ? { ...current, page: 1 } : current));
    }
  }, [isPlaceholderData, isSuccess, page, rows.length, setUrlFilters]);

  // A phone's open sheet pushes its history entry under this address, so the page's own address is
  // left alone there; a desktop has no sheet history and carries the parameter in the page address.
  const showEntry = useCallback(
    (id: string, preview?: DaybookEntry) => {
      const url = withDaybookEntry(window.location.href, id);
      if (!isMobile) replacePageUrl(url);
      setEntry((current) => ({ id, preview, session: (current?.session ?? 0) + 1, url }));
      setEntryOpen(true);
    },
    [isMobile]
  );
  const openEntry = useCallback((row: DaybookEntry) => showEntry(row.id, row), [showEntry]);

  // The sheet moves through the rows of this page, and on to the next or previous page at its edges.
  const pager = useMemo(
    () => ({
      hasNext: page < pageCount,
      hasPrevious: page > 1,
      loadNext: () => setUrlFilters((current) => ({ ...current, page: current.page + 1 })),
      loadPrevious: () => setUrlFilters((current) => ({ ...current, page: current.page - 1 })),
    }),
    [page, pageCount, setUrlFilters]
  );
  const stepper = useDaybookEntryStepper({
    currentId: entry?.id ?? null,
    open: openEntry,
    pager,
    rows,
  });
  const navigation: DaybookEntryNavigation | undefined = stepper.inList
    ? {
        hasNext: stepper.hasNext,
        hasPrevious: stepper.hasPrevious,
        next: stepper.next,
        open: openEntry,
        previous: stepper.previous,
        successorOf: async (entryId: string) => rowAfter(rows, entryId),
      }
    : undefined;

  const historyFilters = useMemo<DaybookHistoryFilters>(
    () => ({ authorId, from, search, to, typeKey }),
    [authorId, from, search, to, typeKey]
  );
  // A change of filters or search goes back to the first page.
  const changeFilters = useCallback(
    (next: DaybookHistoryFilters) => setUrlFilters({ ...next, page: 1 }),
    [setUrlFilters]
  );
  const previousPage = useCallback(
    () => setUrlFilters((current) => ({ ...current, page: current.page - 1 })),
    [setUrlFilters]
  );
  const nextPage = useCallback(
    () => setUrlFilters((current) => ({ ...current, page: current.page + 1 })),
    [setUrlFilters]
  );
  const retryHistory = useCallback(() => refetch(), [refetch]);
  // Closing drops the entry from the address; on a phone the Back that closes the sheet already has.
  const closeEntry = useCallback((open: boolean) => {
    setEntryOpen(open);
    if (!open) clearDaybookEntryUrl();
  }, []);
  useDaybookEntryParam((id) => showEntry(id));

  // Reopen asks for confirmation through the provider's dialog.
  const reopenRow = useCallback(
    (row: DaybookEntry) => requestReopen({ code: row.code, id: row.id, version: row.version }),
    [requestReopen]
  );

  // A cleared History has no page to return to, so the page goes back to the first.
  const returnToFirstPage = useCallback(
    () => setUrlFilters((current) => (current.page === 1 ? current : { ...current, page: 1 })),
    [setUrlFilters]
  );

  // Grouped by the day each entry is for (its entry date), in the order History shows. Each row still shows its done time.
  const groups = useMemo(() => groupRowsByDay(rows, (row) => row.entryDate), [rows]);
  const renderReopen = useCallback(
    (row: DaybookHistoryRow) => (
      <DaybookReopenAction entry={row} onReopen={reopenRow} pending={pendingEntryId === row.id} />
    ),
    [pendingEntryId, reopenRow]
  );
  const renderDoneLine = useCallback(
    (row: DaybookHistoryRow) => <>Done {formatFactoryDateTime(row.doneAt)}</>,
    []
  );
  const doneTime = useCallback((row: DaybookHistoryRow) => row.doneAt, []);

  const typeItems = [
    { label: "All types", value: ALL_TYPES },
    ...(types.data ?? []).map((type) => ({ label: type.label, value: type.key })),
  ];
  const authorItems = [
    { label: "All authors", value: ALL_AUTHORS },
    ...(filterOptions.data?.doneAuthors ?? []).map((author) => ({
      label: author.label,
      value: author.key,
    })),
  ];

  let body: ReactNode;
  if (history.isPending) {
    body = (
      <div aria-busy="true" className="flex min-h-48 items-center justify-center">
        <Spinner aria-label="Loading history" className="text-muted-foreground" />
      </div>
    );
  } else if (history.isError && rows.length === 0) {
    body = (
      <div className="flex flex-col items-center gap-3">
        <FieldError>Could not load history.</FieldError>
        <Button onClick={retryHistory} size="sm" variant="outline">
          Try again
        </Button>
      </div>
    );
  } else if (rows.length === 0) {
    body = (
      <Empty className="border bg-card">
        <EmptyHeader>
          <EmptyTitle>
            {filtered ? "No entries match these filters." : "No done entries."}
          </EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  } else {
    body = (
      <DaybookTimeline<DaybookHistoryRow>
        activeEntryId={entry?.id ?? null}
        groups={groups}
        isAdmin
        onOpenEntry={openEntry}
        renderAction={renderReopen}
        renderFooter={renderDoneLine}
        timeOf={doneTime}
      />
    );
  }

  return (
    <>
      <WorkspaceContent>
        <section className="erp-daybook-history flex min-w-0 flex-col gap-6">
          <header className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading font-semibold text-3xl tracking-tight">History</h1>
            <DaybookClearHistoryControl onCleared={returnToFirstPage} />
          </header>
          <DaybookHistoryToolbar
            authorItems={authorItems}
            filters={historyFilters}
            onChange={changeFilters}
            typeItems={typeItems}
          />
          <div className="flex w-full flex-col gap-6">
            {body}
            <DaybookHistoryPager
              onNext={nextPage}
              onPrevious={previousPage}
              page={page}
              pageCount={pageCount}
              show={history.data !== undefined && total > 0}
            />
          </div>
        </section>
      </WorkspaceContent>
      {entry ? (
        <DaybookEntrySheet
          entryId={entry.id}
          historyUrl={entry.url}
          key={entry.session}
          navigation={navigation}
          onOpenChange={closeEntry}
          onUnavailable={clearDaybookEntryUrl}
          open={entryOpen}
          preview={entry.preview}
        />
      ) : null}
    </>
  );
}
