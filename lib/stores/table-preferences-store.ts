"use client";

import { create } from "zustand";
import {
  TABLE_COLUMN_STORAGE_PREFIX,
  TABLE_COLUMN_STORAGE_VERSION,
} from "@/constants/table-columns";
import { getUserStorageKey } from "@/lib/stores/user-storage";
import { tablePreferencesSchema } from "@/lib/validations/table-preferences";
import type { TableColumnPreferences } from "@/types/table-columns";

interface TablePreferencesState {
  errors: Record<string, string | undefined>;
  load: (tableId: string) => void;
  preferences: Record<string, TableColumnPreferences | undefined>;
  reset: (tableId: string) => void;
  save: (tableId: string, preferences: TableColumnPreferences) => void;
}

export const useTablePreferencesStore = create<TablePreferencesState>((set, get) => ({
  errors: {},
  load: (tableId) => {
    if (Object.hasOwn(get().preferences, tableId)) return;
    let preferences: TableColumnPreferences | undefined;
    let error: string | undefined;
    try {
      const stored = window.localStorage.getItem(
        getUserStorageKey(`${TABLE_COLUMN_STORAGE_PREFIX}${tableId}`)
      );
      if (stored) {
        const parsed = tablePreferencesSchema.safeParse(JSON.parse(stored));
        if (parsed.success) preferences = parsed.data;
        else error = "Saved column settings could not be loaded. Change a setting to replace them.";
      }
    } catch {
      error = "Column settings could not be loaded. You can still customize this view.";
    }
    set((state) => ({
      errors: { ...state.errors, [tableId]: error },
      preferences: { ...state.preferences, [tableId]: preferences },
    }));
  },
  preferences: {},
  reset: (tableId) => {
    let error: string | undefined;
    try {
      window.localStorage.removeItem(getUserStorageKey(`${TABLE_COLUMN_STORAGE_PREFIX}${tableId}`));
    } catch {
      error = "Defaults restored for this session only. Browser storage is unavailable.";
    }
    set((state) => ({
      errors: { ...state.errors, [tableId]: error },
      preferences: { ...state.preferences, [tableId]: undefined },
    }));
  },
  save: (tableId, preferences) => {
    let error: string | undefined;
    try {
      window.localStorage.setItem(
        getUserStorageKey(`${TABLE_COLUMN_STORAGE_PREFIX}${tableId}`),
        JSON.stringify({ ...preferences, version: TABLE_COLUMN_STORAGE_VERSION })
      );
    } catch {
      error = "Changes apply for this session only. Browser storage is unavailable.";
    }
    set((state) => ({
      errors: { ...state.errors, [tableId]: error },
      preferences: { ...state.preferences, [tableId]: preferences },
    }));
  },
}));

export function resetTablePreferencesForUser() {
  useTablePreferencesStore.setState({ errors: {}, preferences: {} });
}
