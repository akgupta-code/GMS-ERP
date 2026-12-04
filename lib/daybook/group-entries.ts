import { factoryDayKey, formatDayKey, previousDayKey } from "@/lib/daybook/factory-time";
import type { DaybookEntry } from "@/types/daybook";

export interface DaybookDayGroup<T extends DaybookEntry = DaybookEntry> {
  entries: T[];
  /** The factory day, `YYYY-MM-DD`. */
  key: string;
  label: string;
}

function dayLabel(key: string, today: string, yesterday: string): string {
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  return formatDayKey(key);
}

/**
 * Groups rows by the factory day `dayOf` gives them, keeping the list's order. Each day's rows are
 * consecutive, because the lists are ordered by that same day.
 */
export function groupRowsByDay<T extends DaybookEntry>(
  rows: readonly T[],
  dayOf: (row: T) => string,
  today: string = factoryDayKey()
): DaybookDayGroup<T>[] {
  const yesterday = previousDayKey(today);
  const groups: DaybookDayGroup<T>[] = [];
  for (const row of rows) {
    const key = dayOf(row);
    const last = groups.at(-1);
    if (last?.key === key) {
      last.entries.push(row);
    } else {
      groups.push({ entries: [row], key, label: dayLabel(key, today, yesterday) });
    }
  }
  return groups;
}

/** The pending feed, grouped by the day each entry was logged on. */
export function groupEntriesByDay(
  entries: readonly DaybookEntry[],
  today: string = factoryDayKey()
): DaybookDayGroup[] {
  return groupRowsByDay(entries, (entry) => entry.entryDate, today);
}
