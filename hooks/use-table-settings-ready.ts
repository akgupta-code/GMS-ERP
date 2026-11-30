"use client";

import { useTableSettingsStore } from "@/lib/stores/table-settings-store";

/**
 * True once the stored page size has loaded from browser storage. A server table keeps its read
 * disabled until then, so its first request already uses the stored size instead of the default
 * that a mounted read would cancel a moment later.
 */
export function useTableSettingsReady(): boolean {
  return useTableSettingsStore((state) => state.hasHydrated);
}
