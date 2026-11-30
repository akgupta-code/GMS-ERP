"use client";

import { create } from "zustand";
import {
  TABLE_SETTINGS_STORAGE_KEY,
  TABLE_SETTINGS_STORAGE_VERSION,
} from "@/constants/table-settings";
import { DEFAULT_PAGE_SIZE, type PageSize } from "@/lib/factory/data";
import { getUserStorageKey } from "@/lib/stores/user-storage";
import { tablePageSizeSchema, tableSettingsSchema } from "@/lib/validations/table-settings";

interface TableSettingsState {
  hasHydrated: boolean;
  load: () => void;
  pageSize: PageSize;
  setPageSize: (pageSize: PageSize) => void;
}

export const useTableSettingsStore = create<TableSettingsState>((set, get) => ({
  hasHydrated: false,
  load: () => {
    if (get().hasHydrated) return;
    let pageSize = DEFAULT_PAGE_SIZE;
    try {
      const stored = window.localStorage.getItem(getUserStorageKey(TABLE_SETTINGS_STORAGE_KEY));
      const parsed = stored ? tableSettingsSchema.safeParse(JSON.parse(stored)) : null;
      if (parsed?.success) ({ pageSize } = parsed.data);
    } catch {
      // Preferences are optional; unavailable storage must not block the workspace.
    }
    set({ hasHydrated: true, pageSize });
  },
  pageSize: DEFAULT_PAGE_SIZE,
  setPageSize: (pageSize) => {
    if (!tablePageSizeSchema.safeParse(pageSize).success || get().pageSize === pageSize) return;
    set({ pageSize });
    try {
      window.localStorage.setItem(
        getUserStorageKey(TABLE_SETTINGS_STORAGE_KEY),
        JSON.stringify({ pageSize, version: TABLE_SETTINGS_STORAGE_VERSION })
      );
    } catch {
      // The preference still applies across tables for this session.
    }
  },
}));

export function resetTableSettingsForUser() {
  useTableSettingsStore.setState({ hasHydrated: false, pageSize: DEFAULT_PAGE_SIZE });
}
