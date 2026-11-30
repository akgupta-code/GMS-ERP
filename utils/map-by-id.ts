/** Rows by id, for the reads that answer a row's usage or version by its id. */
export function mapById<T extends { id: string }>(rows: T[] | undefined): Map<string, T> {
  const map = new Map<string, T>();
  for (const row of rows ?? []) {
    map.set(row.id, row);
  }
  return map;
}
