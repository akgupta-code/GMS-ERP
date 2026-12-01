"use client";

import { create } from "zustand";
import {
  SESSION_STATE_STORAGE_KEY,
  SESSION_STATE_STORAGE_VERSION,
} from "@/constants/session-state";
import { getUserStorageKey, isUserStorageKey } from "@/lib/stores/user-storage";
import { sessionStateEnvelopeSchema } from "@/lib/validations/session-state";

interface SessionStateStore {
  hasHydrated: boolean;
  /** Stores one value and writes the user's whole item back to browser-session storage. */
  setValue: (key: string, value: unknown) => void;
  userId: string | null;
  /** Raw stored values; each consumer validates its own key before reading it. */
  values: Record<string, unknown>;
}

function readStoredValues(userId: string): Record<string, unknown> {
  try {
    const stored = window.sessionStorage.getItem(
      getUserStorageKey(SESSION_STATE_STORAGE_KEY, userId)
    );
    if (!stored) return {};
    const parsed = sessionStateEnvelopeSchema.safeParse(JSON.parse(stored));
    return parsed.success ? parsed.data.values : {};
  } catch {
    // Session state is optional; unreadable storage leaves the defaults in place.
    return {};
  }
}

function writeStoredValues(userId: string, values: Record<string, unknown>): void {
  try {
    window.sessionStorage.setItem(
      getUserStorageKey(SESSION_STATE_STORAGE_KEY, userId),
      JSON.stringify({ values, version: SESSION_STATE_STORAGE_VERSION })
    );
  } catch {
    // The choice still applies for this page view; it just is not kept across navigation.
  }
}

function removeSessionStateItems(): void {
  try {
    const keys = Array.from({ length: window.sessionStorage.length }, (_, index) =>
      window.sessionStorage.key(index)
    );
    for (const key of keys) {
      if (key !== null && isUserStorageKey(key, SESSION_STATE_STORAGE_KEY)) {
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Unavailable storage holds nothing to sweep.
  }
}

export const useSessionStateStore = create<SessionStateStore>((set, get) => ({
  hasHydrated: false,
  setValue: (key, value) => {
    const { userId, values } = get();
    const next = { ...values, [key]: value };
    set({ values: next });
    if (userId !== null) writeStoredValues(userId, next);
  },
  userId: null,
  values: {},
}));

/** Reads one user's stored choices. AppWorkspaceProvider calls it with the id it was given. */
export function loadSessionState(userId: string): void {
  useSessionStateStore.setState({ hasHydrated: true, userId, values: readStoredValues(userId) });
}

/** Drops every user's session state from this tab; called before any sign-out redirect. */
export function clearSessionState(): void {
  removeSessionStateItems();
  useSessionStateStore.setState({ hasHydrated: false, userId: null, values: {} });
}
