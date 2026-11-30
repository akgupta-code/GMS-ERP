import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import type { TableFilters } from "@/types/record-table";

export const INITIAL_TABLE_FILTERS: TableFilters = {
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  search: "",
  status: "all",
};
