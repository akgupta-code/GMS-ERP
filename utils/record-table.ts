import { NUMERIC_RECORD_TABLE_COLUMNS } from "@/constants/record-presentation";
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import { INITIAL_TABLE_FILTERS } from "@/constants/record-table";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import { isBookingSection, type RecordSection } from "@/lib/factory/record-sections";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import type { TableFilters } from "@/types/record-table";

interface TableReadState {
  isPending: boolean;
  isPlaceholderData: boolean;
}

/**
 * True while a paged read has no page to show: its first paint, or the kept previous page for a
 * page, sort or filter that has not arrived. A background refetch of the current page stays false.
 */
export function isTableLoading(read: TableReadState): boolean {
  return read.isPending || read.isPlaceholderData;
}

export function getDefaultTableStatus(_section?: WorkspaceSection): string {
  return INITIAL_TABLE_FILTERS.status;
}

/** The last page the read can show: at least one, and the server's own count when it packs pages. */
export function getTablePageCount(total: number, pageSize: number, pageCount?: number): number {
  return Math.max(1, pageCount ?? Math.ceil(total / pageSize));
}

export function resetTableFilters(filters: TableFilters, section?: WorkspaceSection): TableFilters {
  return {
    ...INITIAL_TABLE_FILTERS,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    status: getDefaultTableStatus(section),
  };
}

export function getTableStatusItems(section: RecordSection) {
  return [
    { label: "All statuses", value: "all" },
    ...(isBookingSection(section)
      ? [
          {
            label: section === "dispatches" ? "Awaiting dispatch" : "Active bookings",
            value: "active",
          },
        ]
      : []),
    ...RECORD_SECTION_CONFIG[section].statuses.map((value) => ({ label: value, value })),
  ];
}

export function isNumericRecordTableColumn(label: string): boolean {
  return NUMERIC_RECORD_TABLE_COLUMNS.some((column) => column === label);
}
