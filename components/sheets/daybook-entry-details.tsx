"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { type DaybookEditableEntry, DaybookEntryForm } from "@/components/forms/daybook-entry-form";
import { DaybookNoteForm, type DaybookNoteSaved } from "@/components/forms/daybook-note-form";
import { DeleteRecordDialog } from "@/components/modals/delete-record-dialog";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DaybookChanges } from "@/components/sheets/daybook-changes";
import { DaybookEntryContent } from "@/components/sheets/daybook-entry-content";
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
import {
  type DaybookSheetEntry,
  sheetEntryFromDetail,
  sheetEntryFromRow,
} from "@/lib/daybook/sheet-entry";
import { patchDaybookRowsFromDetail } from "@/queries/daybook/list-rows";
import { useDaybookEntry } from "@/queries/daybook/use-daybook-entry";
import type {
  DaybookEntry,
  DaybookEntryDetail,
  DaybookHistoryRow,
  DaybookRevision,
} from "@/types/daybook";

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

/** A note this sheet saved, tagged with its entry so it cannot reach another entry the sheet moves to. */
interface SavedNote extends DaybookNoteSaved {
  entryId: string;
}

function editableEntry(entry: DaybookSheetEntry): DaybookEditableEntry {
  return {
    description: entry.description,
    id: entry.id,
    particulars: entry.particulars,
    photos: entry.photos,
    typeKey: entry.typeKey,
    version: entry.version,
  };
}

interface DaybookEntryFooterProps {
  actions: DaybookEntryActions;
  entry: DaybookSheetEntry;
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
 * sheet's header instead. The footer is drawn from the entry the sheet holds, so it shows on first paint.
 */
function DaybookEntryFooter({
  actions,
  entry,
  isAdmin,
  locked,
  navigation,
  nextAfterDone,
  onEdit,
}: DaybookEntryFooterProps) {
  const canEdit = entry.status === "pending" && entry.isOwn;
  const canDone = isAdmin && entry.status === "pending";
  const canReopen = isAdmin && entry.status === "done";
  // A pending entry: only its author. A done entry: any administrator.
  const canDelete =
    (entry.status === "pending" && entry.isOwn) || (entry.status === "done" && isAdmin);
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
              code={entry.code}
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
        reference={entry.code}
      />
    </>
  );
}

interface DaybookEntryViewProps {
  actions: DaybookEntryActions;
  /** The detail read this sheet waits for is still pending: the change warning is on its way. */
  detailPending: boolean;
  /** The earlier version, once read: `undefined` while it loads. */
  earlier: DaybookRevision | null | undefined;
  earlierOpen: boolean;
  entry: DaybookSheetEntry;
  isAdmin: boolean;
  locked: boolean;
  navigation?: DaybookEntryNavigation;
  nextAfterDone: boolean;
  onEdit: () => void;
  onNoteDirtyChange?: (dirty: boolean) => void;
  onNoteSaved: (saved: DaybookNoteSaved) => void;
  onPhotoError: () => void;
  onToggleEarlier: () => void;
  /** The entry whose change the warning reports: the content at open, or the refused Done's read. */
  warning: DaybookEntryDetail | null;
}

function DaybookEntryView({
  actions,
  detailPending,
  earlier,
  earlierOpen,
  entry,
  isAdmin,
  locked,
  navigation,
  nextAfterDone,
  onEdit,
  onNoteDirtyChange,
  onNoteSaved,
  onPhotoError,
  onToggleEarlier,
  warning,
}: DaybookEntryViewProps) {
  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <DaybookEntryContent
          earlier={earlier}
          earlierAvailable={entry.editedAt !== null || entry.contentRevision > 1}
          earlierOpen={earlierOpen}
          entry={entry}
          isAdmin={isAdmin}
          onPhotoError={onPhotoError}
          onToggleEarlier={onToggleEarlier}
        />
        {warning ? (
          <DaybookChanges
            changes={changesSinceView(warning)}
            current={warning}
            earlier={warning.lastView?.snapshot ?? null}
          />
        ) : null}
        {warning === null && detailPending && entry.changedSinceView === true && isAdmin ? (
          <Skeleton className="h-16 w-full" />
        ) : null}
        {isAdmin ? (
          // Keyed by entry, not version: a Done moves the version on and must not drop an unsaved note.
          <DaybookNoteForm
            entryId={entry.id}
            initialNote={entry.accountingNote ?? ""}
            key={entry.id}
            onDirtyChange={onNoteDirtyChange}
            onSaved={onNoteSaved}
            version={entry.version}
          />
        ) : null}
        {actions.actionError ? (
          <p className="text-destructive text-sm" role="alert">
            {actions.actionError}
          </p>
        ) : null}
      </div>
      <DaybookEntryFooter
        actions={actions}
        entry={entry}
        isAdmin={isAdmin}
        locked={locked}
        navigation={navigation}
        nextAfterDone={nextAfterDone}
        onEdit={onEdit}
      />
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
  /** The list row the sheet opened from. The sheet shows it at once; a deep link has none. */
  preview?: DaybookEntry | DaybookHistoryRow;
  /** The entry after this one in its list, read before a Done removes this one. */
  successorOf?: () => Promise<DaybookEntry | null>;
  /** The reference names no entry this member can see: shown as removed, with no read. */
  unavailable?: boolean;
}

/**
 * One entry in full. The sheet renders from the list row it opened from, so nothing waits on a read.
 * The detail is read only where the row cannot supply what is needed: a deep link, a changed entry (its
 * earlier content for the warning), the earlier version when it is asked for, a write the server refused
 * for a stale version or a change, or photo links that no longer load.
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
  unavailable = false,
}: DaybookEntryDetailsProps) {
  const userId = useSessionUserId();
  const queryClient = useQueryClient();
  const { role } = useRole();
  const isAdmin = role === "admin";
  const [wantDetail, setWantDetail] = useState(false);
  const [earlierOpen, setEarlierOpen] = useState(false);
  const [savedNote, setSavedNote] = useState<SavedNote | null>(null);
  const [savedNoteFor, setSavedNoteFor] = useState(entryId);
  if (savedNoteFor !== entryId) {
    setSavedNoteFor(entryId);
    setSavedNote(null);
  }
  const row = useMemo(() => (preview ? sheetEntryFromRow(preview) : undefined), [preview]);
  const needsDetail =
    !unavailable &&
    (row === undefined || (isAdmin && row.changedSinceView === true) || earlierOpen || wantDetail);
  const detailQuery = useDaybookEntry(userId, needsDetail ? entryId : undefined, isAdmin);
  const { data: detail, error, isError, refetch } = detailQuery;
  const fromDetail = useMemo(
    () => (detail ? sheetEntryFromDetail(detail, isAdmin) : undefined),
    [detail, isAdmin]
  );
  const current = fromDetail ?? row;
  // The note save moved the version on without a re-read: the sheet shows that version and note until
  // a read or row carries a version at least as new.
  const entry = useMemo(() => {
    if (current === undefined || savedNote === null || savedNote.entryId !== entryId)
      return current;
    if (savedNote.version <= current.version) return current;
    return { ...current, accountingNote: savedNote.note, version: savedNote.version };
  }, [current, entryId, savedNote]);
  const noteSaved = useCallback(
    (saved: DaybookNoteSaved) => setSavedNote({ entryId, ...saved }),
    [entryId]
  );
  const askForDetail = useCallback(() => setWantDetail(true), []);
  const changedAtOpen = useDaybookOpenReview({
    detail,
    detailFresh: detailQuery.isFetchedAfterMount,
    entry: row,
    entryId,
    isAdmin,
    onRevisionAhead: askForDetail,
    userId,
  });
  const actions = useDaybookEntryActions({
    entry,
    entryId,
    onClosed,
    onDoneNext,
    onStale: askForDetail,
    successorOf,
  });
  const startEdit = useCallback(() => onEditingChange(true), [onEditingChange]);
  const stopEdit = useCallback(() => onEditingChange(false), [onEditingChange]);
  const toggleEarlier = useCallback(() => setEarlierOpen((open) => !open), []);
  const removed = unavailable || isRemovedError(error);
  useEffect(() => {
    if (removed) onUnavailable?.();
  }, [onUnavailable, removed]);
  // The detail is newer than the row: the cached rows take its content, so the list and the sheet agree.
  useEffect(() => {
    if (detail && preview && detail.contentRevision !== preview.contentRevision) {
      patchDaybookRowsFromDetail(queryClient, userId, detail);
    }
  }, [detail, preview, queryClient, userId]);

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
  if (editing) {
    return <DaybookEntryForm entry={editableEntry(entry)} onCancel={stopEdit} onSaved={stopEdit} />;
  }
  const warning = actions.doneBlocked ? (detail ?? null) : changedAtOpen;
  return (
    <DaybookEntryView
      actions={actions}
      detailPending={detail === undefined}
      earlier={detail ? detail.previousRevision : undefined}
      earlierOpen={earlierOpen}
      entry={entry}
      isAdmin={isAdmin}
      locked={locked}
      navigation={navigation}
      nextAfterDone={nextAfterDone}
      onEdit={startEdit}
      onNoteDirtyChange={onNoteDirtyChange}
      onNoteSaved={noteSaved}
      onPhotoError={askForDetail}
      onToggleEarlier={toggleEarlier}
      warning={warning}
    />
  );
}
