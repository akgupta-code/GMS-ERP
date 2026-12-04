"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { DaybookReopenDialog } from "@/components/modals/daybook-reopen-dialog";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { toast } from "@/components/ui/toast";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { ApiError } from "@/lib/api-utils";
import { unknownSaveOutcome } from "@/lib/daybook/save-error";
import { useReopenDaybookEntry } from "@/queries/daybook/use-reopen-daybook-entry";
import { invalidateWrite } from "@/queries/invalidation";

export interface DaybookReopenTarget {
  code: string;
  id: string;
  version: number;
}

interface DaybookReopenContextValue {
  /** The entry whose Reopen is in flight, or null. */
  pendingEntryId: string | null;
  /** Opens the Reopen confirmation for an entry. Nothing is reopened until the reader confirms. */
  requestReopen: (target: DaybookReopenTarget) => void;
  /** Reopens at once, with no confirmation. Only the Undo of a Done uses this. */
  undoDone: (target: DaybookReopenTarget) => void;
}

const DaybookReopenContext = createContext<DaybookReopenContextValue | null>(null);

/**
 * Owns Reopen for the day book screens. A confirmed Reopen (the entry sheet and a History row) opens
 * the one dialog first; the Undo of a Done reopens at once. Both go through `perform`, the only place
 * that calls the reopen mutation.
 */
export function DaybookReopenProvider({ children }: { children: ReactNode }) {
  const userId = useSessionUserId();
  const queryClient = useQueryClient();
  const writeFailure = useWriteFailure();
  const { isPending, mutateAsync: reopen, variables } = useReopenDaybookEntry(userId);
  const [target, setTarget] = useState<DaybookReopenTarget | null>(null);

  const perform = useCallback(
    async (next: DaybookReopenTarget) => {
      try {
        await reopen({ entryId: next.id, version: next.version });
      } catch (cause) {
        const failure = await writeFailure(cause, unknownSaveOutcome, "daybookReopen");
        if (failure instanceof ApiError && failure.status === 404) {
          await invalidateWrite(queryClient, "daybookDelete", userId).catch(() => undefined);
        }
        toast.add({ title: failure.message, type: "error" });
      }
    },
    [queryClient, reopen, userId, writeFailure]
  );

  const requestReopen = useCallback((next: DaybookReopenTarget) => setTarget(next), []);

  const undoDone = useCallback(
    (next: DaybookReopenTarget) => {
      perform(next).catch(() => undefined);
    },
    [perform]
  );

  const onOpenChange = useCallback((open: boolean) => {
    if (!open) setTarget(null);
  }, []);

  const confirm = useCallback(async () => {
    if (target === null) return;
    await perform(target);
    setTarget(null);
  }, [perform, target]);

  const value = useMemo<DaybookReopenContextValue>(
    () => ({
      pendingEntryId: isPending ? (variables?.entryId ?? null) : null,
      requestReopen,
      undoDone,
    }),
    [isPending, requestReopen, undoDone, variables]
  );

  return (
    <DaybookReopenContext.Provider value={value}>
      {children}
      <DaybookReopenDialog
        code={target?.code ?? ""}
        onConfirm={confirm}
        onOpenChange={onOpenChange}
        open={target !== null}
        pending={isPending}
      />
    </DaybookReopenContext.Provider>
  );
}

/** The Reopen actions of the nearest DaybookReopenProvider. */
export function useDaybookReopenConfirm(): DaybookReopenContextValue {
  const value = useContext(DaybookReopenContext);
  if (value === null) {
    throw new Error("useDaybookReopenConfirm must be used inside DaybookReopenProvider.");
  }
  return value;
}
