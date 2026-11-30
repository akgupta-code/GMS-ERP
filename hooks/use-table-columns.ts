"use client";

import { useCallback, useEffect, useMemo } from "react";
import { useTablePreferencesStore } from "@/lib/stores/table-preferences-store";
import type { TableColumn } from "@/types/table-columns";
import {
  isDataColumn,
  mergeColumnOrder,
  orderTableColumns,
  visibleTableColumns,
} from "@/utils/table-columns";

export function useTableColumns(
  tableId: string,
  columns: TableColumn[],
  enabled = true,
  defaultHiddenColumns?: readonly string[]
) {
  const storedPreferences = useTablePreferencesStore((state) => state.preferences[tableId]);
  const storedError = useTablePreferencesStore((state) => state.errors[tableId]);
  const defaults = useMemo(
    () => (defaultHiddenColumns ? { hidden: [...defaultHiddenColumns], order: [] } : undefined),
    [defaultHiddenColumns]
  );
  const preferences = enabled ? (storedPreferences ?? defaults) : undefined;
  const error = enabled ? storedError : undefined;
  const load = useTablePreferencesStore((state) => state.load);
  const save = useTablePreferencesStore((state) => state.save);
  const resetPreferences = useTablePreferencesStore((state) => state.reset);
  useEffect(() => {
    if (enabled) load(tableId);
  }, [enabled, load, tableId]);

  const ordered = useMemo(() => orderTableColumns(columns, preferences), [columns, preferences]);
  const visible = useMemo(() => visibleTableColumns(columns, preferences), [columns, preferences]);
  const visibleIds = useMemo(() => new Set(visible.map((column) => column.id)), [visible]);
  const defaultHiddenIds = useMemo(
    () =>
      columns
        .filter((column) => !column.lock && defaultHiddenColumns?.includes(column.id))
        .map((column) => column.id),
    [columns, defaultHiddenColumns]
  );
  const dataCount = visible.filter(isDataColumn).length;

  const toggle = useCallback(
    (id: string, checked: boolean) => {
      const column = columns.find((item) => item.id === id);
      if (!column || column.lock || (!checked && visibleIds.has(id) && dataCount <= 1)) return;
      const hidden = new Set(preferences?.hidden);
      if (checked) hidden.delete(id);
      else hidden.add(id);
      save(tableId, {
        hidden: [...hidden],
        order: mergeColumnOrder(
          ordered.map((item) => item.id),
          preferences
        ),
      });
    },
    [columns, dataCount, ordered, preferences, save, tableId, visibleIds]
  );

  const move = useCallback(
    (id: string, direction: -1 | 1) => {
      const movable = ordered.filter((column) => !column.lock);
      const index = movable.findIndex((column) => column.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= movable.length) return;
      [movable[index], movable[target]] = [movable[target], movable[index]];
      save(tableId, {
        hidden: preferences?.hidden ?? [],
        order: mergeColumnOrder(
          movable.map((column) => column.id),
          preferences
        ),
      });
    },
    [ordered, preferences, save, tableId]
  );

  const reset = useCallback(() => resetPreferences(tableId), [resetPreferences, tableId]);
  const apply = useCallback(
    (hidden: string[], order: string[]) => save(tableId, { hidden, order }),
    [save, tableId]
  );

  return {
    apply,
    dataCount,
    defaultHiddenIds,
    error,
    move,
    ordered,
    reset,
    toggle,
    visible,
    visibleIds,
  };
}
