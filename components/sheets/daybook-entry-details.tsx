"use client";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { type DaybookEditableEntry, DaybookEntryForm } from "@/components/forms/daybook-entry-form";
import { DaybookNoteForm } from "@/components/forms/daybook-note-form";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DaybookChanges } from "@/components/sheets/daybook-changes";
import {
  DaybookEntryContent,
  type DaybookEntryHeader,
} from "@/components/sheets/daybook-entry-content";
import type { DaybookEntryNavigation } from "@/components/sheets/daybook-entry-sheet";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type DaybookEntryActions,
  isRemovedError,
  useDaybookEntryActions,
} from "@/hooks/use-daybook-entry-actions";
import { useDaybookOpenReview } from "@/hooks/use-daybook-open-review";
import { type DaybookChange, describeChanges } from "@/lib/daybook/changes";
import { useDaybookEntry } from "@/queries/daybook/use-daybook-entry";
import type { DaybookEntry, DaybookEntryDetail, DaybookHistoryRow } from "@/types/daybook";

const REMOVED_MESSAGE = "This entry was removed.";

function DetailSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  );
}

function RemovedNotice() {
  return <p className="text-sm">{REMOVED_MESSAGE}</p>;
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-destructive text-sm" role="alert">
        Could not load this entry.
      </p>
      <Button className="w-fit" onClick={onRetry} size="sm" variant="outline">
        Try again
      </Button>
    </div>
  );
}

/** The body of a state that has no entry view, laid out as the entry view is. */
function StateBody({ children }: { children: ReactNode }) {
  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">{children}</div>
    </div>
  );
}

/** The fields that differ between the content viewed last and the current content. */
function changesSinceView(entry: DaybookEntryDetail): DaybookChange[] {
  const snapshot = entry.lastView?.snapshot ?? null;
  return snapshot ? describeChanges(snapshot, entry) : [];
}

function editableEntry(detail: DaybookEntryDetail): DaybookEditableEntry {
  return {
    description: detail.description,
    id: detail.id,
    particulars: detail.particulars,
    photos: detail.photos,
    typeKey: detail.typeKey,
    version: detail.version,
  };
}

/** A History row carries the Done time; a feed row is pending and carries none. */
function isHistoryRow(row: DaybookEntry | DaybookHistoryRow): row is DaybookHistoryRow {
  return "doneAt" in row;
}

interface DaybookEntryFooterProps {
  actions: DaybookEntryActions;
  detail: DaybookEntryDetail;
  isAdmin: boolean;
  /** Unsaved note text: moving to another entry would discard it, so the steps wait. */
  locked: boolean;
  /** The entry's place in its list. Absent for a notification's deep link, which has no list. */
  navigation?: DaybookEntryNavigation;
  /** A Done moves on to the next entry of the list, so its label says so. */
  nextAfterDone: boolean;
  onEdit: () => void;
}

interface DaybookEntryMenuProps {
  canDelete: boolean;
  canEdit: boolean;
  code: string;
  onDelete: () => void;
  onEdit: () => void;
}

/** The More actions menu: Edit, then Delete below a rule when both apply. */
function DaybookEntryMenu({ canDelete, canEdit, code, onDelete, onEdit }: DaybookEntryMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`More actions for ${code}`}
            className="erp-details-menu-action ml-auto"
            size="icon-sm"
            variant="outline"
          />
        }
      >
        <MoreHorizontalIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="erp-mobile-menu" side="top">
        <DropdownMenuGroup>
          {canEdit ? (
            <DropdownMenuItem onClick={onEdit}>
              <PencilIcon aria-hidden="true" />
              Edit
            </DropdownMenuItem>
          ) : null}
          {canEdit && canDelete ? <DropdownMenuSeparator /> : null}
          {canDelete ? (
            <DropdownMenuItem onClick={onDelete} variant="destructive">
              <Trash2Icon aria-hidden="true" />
              Delete
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The actions that apply to this entry for this role; the server still enforces each one. The primary
 * action sits beside a More actions menu that holds Edit and Delete. On a phone the list steps come
 * first, as square arrow buttons on the same row. From the desktop breakpoint the steps live in the
 * sheet's header instead.
 */
function DaybookEntryFooter({
  actions,
  detail,
  isAdmin,
  locked,
  navigation,
  nextAfterDone,
  onEdit,
}: DaybookEntryFooterProps) {
  const canEdit = detail.status === "pending" && detail.isOwn;
  const canDone = isAdmin && detail.status === "pending";
  const canReopen = isAdmin && detail.status === "done";
  // A pending entry: only its author. A done entry: any administrator.
  const canDelete =
    (detail.status === "pending" && detail.isOwn) || (detail.status === "done" && isAdmin);
  return (
    <>
      {/* The row's classes come from the shared action-row rules: the phone's 44px menu trigger and
          full-width primary action. From md the wrapper dissolves into the footer. */}
      <div className="erp-record-details-footer flex items-center gap-2">
        <div className="erp-details-action-row flex w-full min-w-0 items-center gap-2 md:contents">
          {navigation ? (
            <div className="flex flex-none gap-2 md:hidden">
              <Button
                aria-label="Previous entry"
                className="size-11 flex-none px-0"
                disabled={locked || !navigation.hasPrevious}
                onClick={navigation.previous}
                variant="outline"
              >
                <ArrowLeftIcon aria-hidden="true" />
              </Button>
              <Button
                aria-label="Next entry"
                className="size-11 flex-none px-0"
                disabled={locked || !navigation.hasNext}
                onClick={navigation.next}
                variant="outline"
              >
                <ArrowRightIcon aria-hidden="true" />
              </Button>
            </div>
          ) : null}
          {canDone ? (
            <Button
              className="erp-details-primary-action min-w-0 flex-1 md:flex-none"
              disabled={actions.donePending}
              onClick={actions.confirmDone}
            >
              <CheckIcon aria-hidden="true" data-icon="inline-start" />
              {nextAfterDone ? "Done and next" : "Mark done"}
            </Button>
          ) : null}
          {canReopen ? (
            <Button
              className="erp-details-primary-action min-w-0 flex-1 md:flex-none"
              disabled={actions.reopenPending}
              onClick={actions.reopenEntry}
              variant="outline"
            >
              <RotateCcwIcon aria-hidden="true" data-icon="inline-start" />
              Reopen
            </Button>
          ) : null}
          {canEdit || canDelete ? (
            <DaybookEntryMenu
              canDelete={canDelete}
              canEdit={canEdit}
              code={detail.code}
              onDelete={actions.openDelete}
              onEdit={onEdit}
            />
          ) : null}
        </div>
      </div>
      <DeleteRecordDialog
        error={actions.deleteError}
        onConfirm={actions.confirmDelete}
        onOpenChange={actions.onDeleteOpenChange}
        open={actions.deleting}
        pending={actions.deletePending}
        reference={detail.code}
      />
    </>
  );
}

interface DaybookEntryViewProps {
  actions: DaybookEntryActions;
  /** The full entry, or `undefined` while the detail read is pending. */
  detail: DaybookEntryDetail | undefined;
  doneAt: string | null;
  earlierOpen: boolean;
  /** The entry as the clicked row showed it, or the detail. */
  entry: DaybookEntryHeader;
  isAdmin: boolean;
  locked: boolean;
  navigation?: DaybookEntryNavigation;
  nextAfterDone: boolean;
  onEdit: () => void;
  onNoteDirtyChange?: (dirty: boolean) => void;
  onToggleEarlier: () => void;
  status: "done" | "pending";
  /** The entry whose change the warning reports: the content at open, or the refused Done's read. */
  warning: DaybookEntryDetail | null;
}

function DaybookEntryView({
  actions,
  detail,
  doneAt,
  earlierOpen,
  entry,
  isAdmin,
  locked,
  navigation,
  nextAfterDone,
  onEdit,
  onNoteDirtyChange,
  onToggleEarlier,
  status,
  warning,
}: DaybookEntryViewProps) {
  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <DaybookEntryContent
          detail={detail}
          doneAt={doneAt}
          earlierOpen={earlierOpen}
          entry={entry}
          isAdmin={isAdmin}
          onToggleEarlier={onToggleEarlier}
          status={status}
        />
        {warning ? (
          <DaybookChanges
            changes={changesSinceView(warning)}
            currentPhotos={warning.photos}
            earlierPhotos={warning.lastView?.snapshot?.photos ?? []}
          />
        ) : null}
        {warning === null && detail === undefined && entry.changedSinceView === true ? (
          <Skeleton className="h-16 w-full" />
        ) : null}
        {isAdmin ? (
          // Keyed by entry, not version: a Done moves the version on and must not drop an unsaved note.
          <DaybookNoteForm
            entryId={entry.id}
            initialNote={entry.accountingNote ?? ""}
            key={entry.id}
            onDirtyChange={onNoteDirtyChange}
            version={entry.version}
          />
        ) : null}
        {actions.actionError ? (
          <p className="text-destructive text-sm" role="alert">
            {actions.actionError}
          </p>
        ) : null}
      </div>
      {detail ? (
        <DaybookEntryFooter
          actions={actions}
          detail={detail}
          isAdmin={isAdmin}
          locked={locked}
          navigation={navigation}
          nextAfterDone={nextAfterDone}
          onEdit={onEdit}
        />
      ) : null}
    </div>
  );
}

interface DaybookEntryDetailsProps {
  /** Whether the entry is open in the edit form. The sheet owns it, for its title. */
  editing: boolean;
  entryId: string;
  /** Unsaved note text: moving to another entry would discard it. */
  locked?: boolean;
  /** The entry's place in its list, for the phone's Previous and Next. */
  navigation?: DaybookEntryNavigation;
  /** A Done moves on to the next entry, so the button says "Done and next". */
  nextAfterDone?: boolean;
  /** Closes the sheet after the entry is marked done or deleted, or once it is gone. */
  onClosed: () => void;
  /** Opens the entry a Done moves on to (`null` closes the sheet). */
  onDoneNext?: (next: DaybookEntry | null) => void;
  onEditingChange: (editing: boolean) => void;
  /** Reports whether the administrator's accounting note has unsaved text. */
  onNoteDirtyChange?: (dirty: boolean) => void;
  /** Reported once when the read says the entry is gone or not visible to this member. */
  onUnavailable?: () => void;
  /** The row the sheet opened from. It paints the card while the detail read is pending. */
  preview?: DaybookEntry | DaybookHistoryRow;
  /** The entry after this one in its list, read before a Done removes this one. */
  successorOf?: () => Promise<DaybookEntry | null>;
}

/**
 * One entry in full. Each open reads the entry again, so the change warning and the recorded view
 * reflect the entry as it stands now. A row the sheet opened from paints at once; the detail fills
 * what the row cannot supply.
 */
export function DaybookEntryDetails({
  editing,
  entryId,
  locked = false,
  navigation,
  nextAfterDone = false,
  onClosed,
  onDoneNext,
  onEditingChange,
  onNoteDirtyChange,
  onUnavailable,
  preview,
  successorOf,
}: DaybookEntryDetailsProps) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const isAdmin = role === "admin";
  const detailQuery = useDaybookEntry(userId, entryId);
  const { data: detail, error, isError, refetch } = detailQuery;
  const changedAtOpen = useDaybookOpenReview({
    detail,
    fetchedThisOpen: detailQuery.isFetchedAfterMount,
    isAdmin,
    refetch,
    userId,
  });
  const actions = useDaybookEntryActions({
    detail,
    entryId,
    onClosed,
    onDoneNext,
    successorOf,
  });
  const [earlierOpen, setEarlierOpen] = useState(false);
  const startEdit = useCallback(() => onEditingChange(true), [onEditingChange]);
  const stopEdit = useCallback(() => onEditingChange(false), [onEditingChange]);
  const toggleEarlier = useCallback(() => setEarlierOpen((open) => !open), []);
  const removed = isRemovedError(error);
  useEffect(() => {
    if (removed) onUnavailable?.();
  }, [onUnavailable, removed]);

  const entry = detail ?? preview;
  if (removed) {
    return (
      <StateBody>
        <RemovedNotice />
      </StateBody>
    );
  }
  // A failed read keeps the row on screen and adds no copy; only a sheet with no row shows it.
  if (entry === undefined) {
    return <StateBody>{isError ? <LoadFailed onRetry={refetch} /> : <DetailSkeleton />}</StateBody>;
  }
  if (editing && detail !== undefined) {
    return (
      <StateBody>
        <DaybookEntryForm entry={editableEntry(detail)} onCancel={stopEdit} onSaved={stopEdit} />
      </StateBody>
    );
  }
  const historyDoneAt = preview !== undefined && isHistoryRow(preview) ? preview.doneAt : null;
  const doneAt = detail ? detail.doneAt : historyDoneAt;
  const status = detail?.status ?? (historyDoneAt === null ? "pending" : "done");
  const warning = actions.doneBlocked ? (detail ?? null) : changedAtOpen;
  return (
    <DaybookEntryView
      actions={actions}
      detail={detail}
      doneAt={doneAt}
      earlierOpen={earlierOpen}
      entry={entry}
      isAdmin={isAdmin}
      locked={locked}
      navigation={navigation}
      nextAfterDone={nextAfterDone}
      onEdit={startEdit}
      onNoteDirtyChange={onNoteDirtyChange}
      onToggleEarlier={toggleEarlier}
      status={status}
      warning={warning}
    />
  );
}
