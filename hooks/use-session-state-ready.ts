"use client";

import { useSessionStateStore } from "@/lib/stores/session-state-store";

/**
 * True once this user's session choices have loaded. A read that depends on one keeps its request
 * disabled until then, so the first request already carries the kept choice.
 */
export function useSessionStateReady(): boolean {
  return useSessionStateStore((state) => state.hasHydrated);
}
