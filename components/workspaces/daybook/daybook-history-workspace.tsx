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
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { DaybookReopenAction } from "@/components/workspaces/daybook/daybook-done-action";
import {
  type DaybookHistoryFilters,
  DaybookHistoryToolbar,
} from "@/components/workspaces/daybook/daybook-history-toolbar";
import { DaybookLoadMore } from "@/components/workspaces/daybook/daybook-load-more";
import { DaybookTimeline } from "@/components/workspaces/daybook/daybook-timeline";
import { DAYBOOK_PATH } from "@/constants/daybook";
import { rowAfter, useDaybookEntryStepper } from "@/hooks/use-daybook-entry-stepper";
import {
  clearDaybookEntryUrl,
  type DaybookEntryTarget,
  knownDaybookEntryCode,
  useDaybookEntryParam,
  withDaybookEntry,
} from "@/hooks/use-daybook-entry-url";
import { useDaybookHistoryFilters } from "@/hooks/use-daybook-filter-params";
import { useIsMobile } from "@/hooks/use-mobile";
import { replacePageUrl } from "@/hooks/use-mobile-back-navigation";
import { useWriteFailure } from "@/hooks/use-write-failure";
import type { DaybookEntryReference } from "@/lib/daybook/entry-reference";
import { formatFactoryDateTime } from "@/lib/daybook/factory-time";
import { groupRowsByDay } from "@/lib/daybook/group-entries";
import { unknownSaveOutcome } from "@/lib/daybook/save-error";
import { useClearDaybookHistory } from "@/queries/daybook/use-clear-daybook-history";
import { useDaybookFilterOptions } from "@/queries/daybook/use-daybook-filter-options";
import { useDaybookFormContext } from "@/queries/daybook/use-daybook-form-context";
import { useDaybookHistoryFeed } from "@/queries/daybook/use-daybook-history-feed";
import { useDaybookHistoryTotal } from "@/queries/daybook/use-daybook-history-total";
import type { DaybookEntry, DaybookHistoryRow } from "@/types/daybook";

const ALL_TYPES = "all";
const ALL_AUTHORS = "all";
const NO_OP = () => undefined;

interface OpenEntry {
  /** The `DBK-n` code, or `null` for an id-only address the page does not know the code of. */
  code: string | null;
  id: string;
  /** The reference names no entry this member can see: the sheet shows that it was removed. */
  missing?: boolean;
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

/**
 * Clear history: the header button, disabled while no done entry exists, and its confirmation. Clearing
 * deletes every done entry and its photos now; pending entries are kept.
 */
function DaybookClearHistoryControl() {
  const userId = useSessionUserId();
  const writeFailure = useWriteFailure();
  const clearHistory = useClearDaybookHistory(userId);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Whether any done entry exists is read from History without a filter.
  const { data: doneTotal = 0 } = useDaybookHistoryTotal(userId);
  const anyDone = doneTotal > 0;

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
    } catch (cause) {
      const failure = await writeFailure(cause, unknownSaveOutcome, "daybookClearHistory");
      setError(failure.message);
    }
  }, [clearHistory, writeFailure]);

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
  // The search and filters live in the URL, so a refresh or a shared link keeps them.
  const [urlFilters, setUrlFilters] = useDaybookHistoryFilters();
  const { authorId, from, search, to, typeKey } = urlFilters;
  const [entry, setEntry] = useState<OpenEntry | null>(null);
  const [entryOpen, setEntryOpen] = useState(false);
  const isMobile = useIsMobile();
  const trimmedSearch = search.trim();
  const filterOptions = useDaybookFilterOptions(userId);
  const history = useDaybookHistoryFeed(userId, {
    authorId: authorId === ALL_AUTHORS ? null : authorId,
    from: from || null,
    search: trimmedSearch,
    to: to || null,
    typeKey: typeKey === ALL_TYPES ? null : typeKey,
  });
  const { fetchNextPage, hasNextPage, isError, isFetchingNextPage, isPending, refetch } = history;
  const rows = useMemo(
    () => history.data?.pages.flatMap((page) => page.rows) ?? [],
    [history.data]
  );
  const filtered = hasHistoryFilters({ authorId, from, search: trimmedSearch, to, typeKey });
  const loadMore = useCallback(() => {
    fetchNextPage().catch(NO_OP);
  }, [fetchNextPage]);

  // A phone's open sheet pushes its history entry under this address, so the page's own address is
  // left alone there; a desktop has no sheet history and carries the parameter in the page address.
  // The address names the entry by its `DBK-n` code, or by its id while the page does not know the code.
  const showEntry = useCallback(
    (id: string, preview?: DaybookEntry, code?: string | null) => {
      const knownCode = knownDaybookEntryCode(id, rows, preview?.code ?? code);
      const url = withDaybookEntry(window.location.href, knownCode ?? id);
      if (!isMobile) replacePageUrl(url);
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

  // The sheet moves through the loaded rows, and asks for the next chunk at the last one.
  const pager = useMemo(
    () => ({
      hasNext: hasNextPage,
      hasPrevious: false,
      loadNext: loadMore,
      loadPrevious: NO_OP,
    }),
    [hasNextPage, loadMore]
  );
  const stepper = useDaybookEntryStepper({
    currentId: entry?.id ?? null,
    open: openEntry,
    pager,
    rows,
  });
  // The row after an entry, fetching the next chunk when the entry is the last one loaded.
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
  const navigation: DaybookEntryNavigation | undefined = stepper.inList
    ? {
        hasNext: stepper.hasNext,
        hasPrevious: stepper.hasPrevious,
        next: stepper.next,
        open: openEntry,
        previous: stepper.previous,
        successorOf,
      }
    : undefined;

  // Every filter and the search back to their defaults. The list starts again from its top.
  const clearFilters = useCallback(
    () =>
      setUrlFilters({
        authorId: ALL_AUTHORS,
        from: "",
        search: "",
        to: "",
        typeKey: ALL_TYPES,
      }),
    [setUrlFilters]
  );
  const retryHistory = useCallback(() => refetch(), [refetch]);
  // Closing drops the entry from the address; on a phone the Back that closes the sheet already has.
  const closeEntry = useCallback((open: boolean) => {
    setEntryOpen(open);
    if (!open) clearDaybookEntryUrl();
  }, []);
  useDaybookEntryParam({
    findLoaded,
    onMissing: showMissing,
    onOpen: openReference,
    opened: entry,
    sheetOpen: entryOpen,
  });

  // Reopen asks for confirmation through the provider's dialog.
  const reopenRow = useCallback(
    (row: DaybookEntry) => requestReopen({ code: row.code, id: row.id, version: row.version }),
    [requestReopen]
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
  if (isPending) {
    body = (
      <div aria-busy="true" className="flex min-h-48 items-center justify-center">
        <Spinner aria-label="Loading history" className="text-muted-foreground" />
      </div>
    );
  } else if (isError && rows.length === 0) {
    body = (
      <div className="flex flex-col items-center gap-3">
        <FieldError>Could not load history.</FieldError>
        <Button onClick={retryHistory} size="sm" variant="outline">
          Try again
        </Button>
      </div>
    );
  } else if (rows.length === 0 && filtered) {
    body = (
      <RecordEmptyState
        copy={{ title: "No done entries" }}
        hasRecords
        onClearFilters={clearFilters}
      />
    );
  } else if (rows.length === 0) {
    body = (
      <Empty className="border bg-card">
        <EmptyHeader>
          <EmptyTitle>No done entries.</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  } else {
    body = (
      <>
        <DaybookTimeline<DaybookHistoryRow>
          activeEntryId={entry?.id ?? null}
          groups={groups}
          isAdmin
          onOpenEntry={openEntry}
          renderAction={renderReopen}
          renderFooter={renderDoneLine}
          timeOf={doneTime}
        />
        <DaybookLoadMore
          errorMessage="Could not load history."
          hasMore={hasNextPage}
          isError={isError}
          isFetching={isFetchingNextPage}
          loadingLabel="Loading history"
          onLoadMore={loadMore}
          onRetry={retryHistory}
        />
      </>
    );
  }

  return (
    <>
      <WorkspaceContent>
        <section className="erp-daybook-history flex min-w-0 flex-col gap-6">
          <header className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading font-semibold text-3xl tracking-tight">History</h1>
            <DaybookClearHistoryControl />
          </header>
          <DaybookHistoryToolbar
            authorItems={authorItems}
            filters={urlFilters}
            onChange={setUrlFilters}
            typeItems={typeItems}
          />
          <div className="flex w-full flex-col gap-6">{body}</div>
        </section>
      </WorkspaceContent>
      {entry ? (
        <DaybookEntrySheet
          entryId={entry.id}
          historyUrl={entry.url}
          navigation={navigation}
          onOpenChange={closeEntry}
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
