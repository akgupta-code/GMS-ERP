"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { toast } from "@/components/ui/toast";
import { useDaybookDoneToast } from "@/hooks/use-daybook-done-toast";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { ApiError } from "@/lib/api-utils";
import { unknownSaveOutcome } from "@/lib/daybook/save-error";
import { useMarkDaybookDone } from "@/queries/daybook/use-mark-daybook-done";
import { invalidateWrite } from "@/queries/invalidation";
import type { DaybookEntry } from "@/types/daybook";

const NO_IDS: ReadonlySet<string> = new Set();

/**
 * Mark done from the feed, for an administrator. It sends the row's version with no acknowledged
 * revision. Every refusal ends visibly: a change after this administrator's view opens the entry sheet,
 * where the changes show and Done can be confirmed; anything else shows the server's message as a toast.
 * Where the row is stale (the server refused its version, or the entry
 * was removed), the feed is read again, so the row leaves or updates instead of silently reverting.
 */
export function useDaybookQuickDone(onOpenEntry: (entry: DaybookEntry) => void) {
  const userId = useSessionUserId();
  const queryClient = useQueryClient();
  const writeFailure = useWriteFailure();
  const { mutateAsync: markDone } = useMarkDaybookDone(userId);
  const announceDone = useDaybookDoneToast();
  const [pendingDoneIds, setPendingDoneIds] = useState<ReadonlySet<string>>(NO_IDS);
  // A second tap while the first request is in flight does not send a second Done.
  const inFlight = useRef<Set<string>>(new Set());

  const markEntryDone = useCallback(
    async (entry: DaybookEntry) => {
      if (inFlight.current.has(entry.id)) return;
      inFlight.current.add(entry.id);
      setPendingDoneIds((ids) => new Set(ids).add(entry.id));
      try {
        const done = await markDone({
          entryId: entry.id,
          input: { acknowledgedRevision: null, version: entry.version },
        });
        announceDone(entry, done.version);
      } catch (cause) {
        const failure = await writeFailure(cause, unknownSaveOutcome, "daybookDone");
        if (failure instanceof ApiError && failure.code === "CHANGED_AFTER_VIEW") {
          onOpenEntry(entry);
          return;
        }
        if (failure instanceof ApiError && failure.status === 404) {
          // The entry is gone: the feed is read again so it leaves the list.
          await invalidateWrite(queryClient, "daybookDone", userId).catch(() => undefined);
        }
        toast.add({ title: failure.message, type: "error" });
      } finally {
        inFlight.current.delete(entry.id);
        setPendingDoneIds((ids) => {
          const next = new Set(ids);
          next.delete(entry.id);
          return next;
        });
      }
    },
    [announceDone, markDone, onOpenEntry, queryClient, userId, writeFailure]
  );

  return { markEntryDone, pendingDoneIds };
}
