"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { ApiError } from "@/lib/api-utils";
import { invalidateRefusal, invalidateWrite, type WriteKind } from "@/queries/invalidation";

interface WriteFailureOptions {
  /** A refusal another member may already have resolved reads again before the message shows. */
  refreshOn400?: boolean;
}

/**
 * The error a caught write throws, keeping a server refusal as it is and wrapping an unknown
 * outcome. A refused write means the ledger moved elsewhere, so the reads that write can change
 * are taken again before the caller shows the server's message.
 */
export function useWriteFailure() {
  const userId = useSessionUserId();
  const queryClient = useQueryClient();
  const refreshReads = useCallback(
    (write: WriteKind) => invalidateWrite(queryClient, write, userId).catch(() => undefined),
    [queryClient, userId]
  );
  const refreshRefusal = useCallback(
    (write: WriteKind) => invalidateRefusal(queryClient, write, userId).catch(() => undefined),
    [queryClient, userId]
  );
  return useCallback(
    async (
      error: unknown,
      unknownOutcome: (cause: unknown) => Error,
      write: WriteKind,
      options: WriteFailureOptions = {}
    ): Promise<Error> => {
      if (!(error instanceof ApiError)) return unknownOutcome(error);
      if (error.status === 400) await refreshRefusal(write);
      if (error.status === 409 || (options.refreshOn400 === true && error.status === 400)) {
        await refreshReads(write);
      }
      return error;
    },
    [refreshReads, refreshRefusal]
  );
}
