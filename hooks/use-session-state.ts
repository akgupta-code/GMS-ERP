"use client";

import { type SetStateAction, useCallback, useMemo } from "react";
import type { ZodType } from "zod";
import { useSessionStateReady } from "@/hooks/use-session-state-ready";
import { useSessionStateStore } from "@/lib/stores/session-state-store";

function readStoredValue<T>(raw: unknown, schema: ZodType<T>, fallback: T): T {
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : fallback;
}

/**
 * An in-page choice kept for the browser session. A stored value that fails `schema` reads as
 * `fallback`. `ready` turns true once this user's choices have loaded.
 */
export function useSessionState<T>(
  key: string,
  schema: ZodType<T>,
  fallback: T
): readonly [T, (update: SetStateAction<T>) => void, boolean] {
  const ready = useSessionStateReady();
  const raw = useSessionStateStore((state) => state.values[key]);
  const stored = useMemo(() => readStoredValue(raw, schema, fallback), [fallback, raw, schema]);
  const setStored = useCallback(
    (update: SetStateAction<T>) => {
      const { setValue, values } = useSessionStateStore.getState();
      const current = readStoredValue(values[key], schema, fallback);
      const next = typeof update === "function" ? (update as (current: T) => T)(current) : update;
      setValue(key, next);
    },
    [fallback, key, schema]
  );
  return [stored, setStored, ready] as const;
}
