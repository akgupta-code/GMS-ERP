import type { TableColumn, TableColumnPreferences } from "@/types/table-columns";

export function orderTableColumns(
  columns: TableColumn[],
  preferences: TableColumnPreferences | undefined
): TableColumn[] {
  const movable = columns.filter((column) => !column.lock);
  const byId = new Map(movable.map((column) => [column.id, column]));
  const ordered: TableColumn[] = [];
  for (const id of preferences?.order ?? []) {
    const column = byId.get(id);
    if (column) {
      ordered.push(column);
      byId.delete(id);
    }
  }
  return [
    ...columns.filter((column) => column.lock === "start"),
    ...ordered,
    ...byId.values(),
    ...columns.filter((column) => column.lock === "end"),
  ];
}

export function visibleTableColumns(
  columns: TableColumn[],
  preferences: TableColumnPreferences | undefined
): TableColumn[] {
  const ordered = orderTableColumns(columns, preferences);
  const hidden = new Set(preferences?.hidden);
  const visible = ordered.filter((column) => column.lock || !hidden.has(column.id));
  // A saved preference must never leave only selection/actions/group strips.
  if (!visible.some(isDataColumn)) {
    const first = ordered.find(isDataColumn);
    if (first) return ordered.filter((column) => column.id === first.id || column.lock);
  }
  return visible;
}

export function isDataColumn(column: TableColumn): boolean {
  return !column.role && column.lock !== "end";
}

export function mergeColumnOrder(
  order: string[],
  preferences: TableColumnPreferences | undefined
): string[] {
  const current = new Set(order);
  return [...order, ...(preferences?.order ?? []).filter((id) => !current.has(id))];
}
