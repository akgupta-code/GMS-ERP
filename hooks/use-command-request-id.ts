"use client";

import { useCallback, useRef } from "react";
import { createRecordId } from "@/lib/factory/create-record-id";

/**
 * One request id per command. A retry of the same command reuses it so the server can
 * recognise it; a changed command, or a completed one, starts a new id.
 */
export function useCommandRequestId() {
  const attempt = useRef<{ key: string; requestId: string } | null>(null);
  const requestIdFor = useCallback((key: string) => {
    const { current } = attempt;
    if (current?.key === key) return current.requestId;
    const next = { key, requestId: createRecordId() };
    attempt.current = next;
    return next.requestId;
  }, []);
  const complete = useCallback(() => {
    attempt.current = null;
  }, []);
  return { complete, requestIdFor };
}
