"use client";

import { useCallback, useState } from "react";
import type { FactoryRecord } from "@/lib/factory/data";
import { errorMessage } from "@/utils/error-message";

interface RecordDeleteOptions<T extends { id: string }> {
  /** Runs after a successful delete, once the dialog has closed. */
  onDeleted?: () => void;
  /** The reference the dialog names; defaults to the record's id. */
  referenceOf?: (record: T) => string;
  /** Deletes the record; a refusal rejects with the server's message, which the dialog shows. */
  remove: (record: T) => Promise<void>;
}

/**
 * The confirm-and-delete flow every record table shares: the row or sheet asks for a delete, the
 * dialog confirms it, and a refusal stays on the dialog with the server's message.
 */
export function useRecordDelete<T extends { id: string } = FactoryRecord>({
  onDeleted,
  referenceOf,
  remove,
}: RecordDeleteOptions<T>) {
  const [target, setTarget] = useState<T | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const request = useCallback((record: T) => {
    setTarget(record);
    setError(null);
  }, []);

  const changeOpen = useCallback(
    (open: boolean) => {
      if (open || pending) return;
      setTarget(null);
      setError(null);
    },
    [pending]
  );

  const confirm = useCallback(async () => {
    if (!target) return;
    setPending(true);
    setError(null);
    try {
      await remove(target);
      setTarget(null);
      onDeleted?.();
    } catch (cause) {
      setError(errorMessage(cause, "Record could not be deleted."));
    } finally {
      setPending(false);
    }
  }, [onDeleted, remove, target]);

  return {
    dialog: {
      error,
      onConfirm: confirm,
      onOpenChange: changeOpen,
      open: target !== null,
      pending,
      reference: target === null ? "" : (referenceOf?.(target) ?? target.id),
    },
    request,
  };
}
