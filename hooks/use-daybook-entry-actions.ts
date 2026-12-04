"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { useDaybookReopenConfirm } from "@/components/providers/daybook-reopen-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { useDaybookDoneToast } from "@/hooks/use-daybook-done-toast";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { ApiError } from "@/lib/api-utils";
import { unknownSaveOutcome } from "@/lib/daybook/save-error";
import { useDeleteDaybookEntry } from "@/queries/daybook/use-delete-daybook-entry";
import { useMarkDaybookDone } from "@/queries/daybook/use-mark-daybook-done";
import { invalidateWrite } from "@/queries/invalidation";
import type { DaybookEntry, DaybookEntryDetail } from "@/types/daybook";

/** Whether a read or write found the entry gone (the API's 404). */
export function isRemovedError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

interface DaybookEntryActionsInput {
  detail: DaybookEntryDetail | undefined;
  entryId: string;
  /** Closes the sheet once the entry is deleted or gone, and after a Done when no next entry opens. */
  onClosed: () => void;
  /** Opens the entry a Done moves on to; `null` means there is none, and the sheet closes. */
  onDoneNext?: (next: DaybookEntry | null) => void;
  /** The entry after this one in the list. Read before the Done, which removes this one from the feed. */
  successorOf?: () => Promise<DaybookEntry | null>;
}

/**
 * The Done, Reopen and Delete actions for one open entry, with their pending and refusal state. A
 * Done refused for a change after the view is confirmed by sending the entry's current content
 * revision on the next Done.
 */
export function useDaybookEntryActions({
  detail,
  entryId,
  onClosed,
  onDoneNext,
  successorOf,
}: DaybookEntryActionsInput) {
  const userId = useSessionUserId();
  const queryClient = useQueryClient();
  const writeFailure = useWriteFailure();
  const announceDone = useDaybookDoneToast();
  const { mutateAsync: markDone, isPending: donePending } = useMarkDaybookDone(userId);
  const { pendingEntryId, requestReopen } = useDaybookReopenConfirm();
  const { mutateAsync: remove, isPending: deletePending } = useDeleteDaybookEntry(userId);
  const [doneBlocked, setDoneBlocked] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const refreshIfRemoved = useCallback(
    async (error: Error) => {
      if (isRemovedError(error)) {
        await invalidateWrite(queryClient, "daybookDelete", userId);
      }
    },
    [queryClient, userId]
  );

  const confirmDone = useCallback(async () => {
    if (detail === undefined) return;
    setActionError(null);
    // Read before the request: a successful Done removes this entry from the list it is in.
    // A failed read of the next page closes the sheet rather than blocking the Done.
    let next: DaybookEntry | null = null;
    try {
      next = (await successorOf?.()) ?? null;
    } catch {
      next = null;
    }
    try {
      const done = await markDone({
        entryId,
        input: {
          acknowledgedRevision: doneBlocked ? detail.contentRevision : null,
          version: detail.version,
        },
      });
      announceDone({ code: detail.code, id: entryId }, done.version);
      if (onDoneNext) onDoneNext(next);
      else onClosed();
    } catch (cause) {
      const failure = await writeFailure(cause, unknownSaveOutcome, "daybookDone");
      if (failure instanceof ApiError && failure.code === "CHANGED_AFTER_VIEW") {
        setDoneBlocked(true);
        return;
      }
      await refreshIfRemoved(failure);
      setActionError(failure.message);
    }
  }, [
    announceDone,
    detail,
    doneBlocked,
    entryId,
    markDone,
    onClosed,
    onDoneNext,
    refreshIfRemoved,
    successorOf,
    writeFailure,
  ]);

  // Reopen asks for confirmation first; the provider's dialog performs it.
  const reopenEntry = useCallback(() => {
    if (detail === undefined) return;
    requestReopen({ code: detail.code, id: entryId, version: detail.version });
  }, [detail, entryId, requestReopen]);
  const reopenPending = pendingEntryId === entryId;

  const openDelete = useCallback(() => setDeleting(true), []);

  const onDeleteOpenChange = useCallback((open: boolean) => {
    setDeleting(open);
    if (!open) setDeleteError(null);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (detail === undefined) return;
    setDeleteError(null);
    try {
      await remove({ entryId, version: detail.version });
      setDeleting(false);
      onClosed();
    } catch (cause) {
      const failure = await writeFailure(cause, unknownSaveOutcome, "daybookDelete");
      if (isRemovedError(failure)) {
        await refreshIfRemoved(failure);
        setDeleting(false);
        onClosed();
        return;
      }
      setDeleteError(failure.message);
    }
  }, [detail, entryId, onClosed, refreshIfRemoved, remove, writeFailure]);

  return {
    actionError,
    confirmDelete,
    confirmDone,
    deleteError,
    deletePending,
    deleting,
    doneBlocked,
    donePending,
    onDeleteOpenChange,
    openDelete,
    reopenEntry,
    reopenPending,
  };
}

export type DaybookEntryActions = ReturnType<typeof useDaybookEntryActions>;
