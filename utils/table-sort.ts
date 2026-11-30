export type SortDirection = "ascending" | "descending";

export interface TableSort {
  direction: SortDirection;
  id: string;
}

const sortCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Cycles a column through ascending, descending, then back to unsorted. */
export function toggleTableSort(current: TableSort | null, id: string): TableSort | null {
  if (current?.id !== id) {
    return { direction: "ascending", id };
  }
  return current.direction === "ascending" ? { direction: "descending", id } : null;
}

function compareSortValues(left: string | number, right: string | number): number {
  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }
  return sortCollator.compare(String(left), String(right));
}

/** Returns the rows ordered by the active column, or the original order when unsorted. */
export function sortByDirection<T>(
  rows: T[],
  sort: TableSort | null,
  value: (row: T) => string | number
): T[] {
  if (!sort) {
    return rows;
  }
  const direction = sort.direction === "ascending" ? 1 : -1;
  return [...rows].sort((left, right) => direction * compareSortValues(value(left), value(right)));
}
