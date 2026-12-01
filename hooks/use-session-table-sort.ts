"use client";

import { type Dispatch, type SetStateAction, useMemo } from "react";
import { useSessionState } from "@/hooks/use-session-state";
import { tableSortSchema } from "@/lib/validations/session-state";
import type { TableSort } from "@/utils/table-sort";

/**
 * A table's sort order, kept for the browser session. `sortIds` lists the columns the table sorts
 * by, so a stored column that no longer exists falls back to unsorted.
 */
export function useSessionTableSort(
  tableId: string,
  sortIds: readonly [string, ...string[]]
): readonly [TableSort | null, Dispatch<SetStateAction<TableSort | null>>] {
  const schema = useMemo(() => tableSortSchema(sortIds), [sortIds]);
  const [sort, setSort] = useSessionState<TableSort | null>(`sort:${tableId}`, schema, null);
  return [sort, setSort] as const;
}
