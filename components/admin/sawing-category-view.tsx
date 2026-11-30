"use client";

import { useMemo } from "react";
import {
  type MasterTableRead,
  PagedMasterCategoryView,
} from "@/components/admin/paged-master-category-view";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { sawingMachineToMasterRecord } from "@/lib/mappers/master-sawing-machine";
import { useSawingMachineTable } from "@/queries/sawing-machines/use-sawing-machine-table";
import type { TableFilters } from "@/types/record-table";
import type { SawingMachineTableParams } from "@/types/sawing-machine";
import type { TableSort } from "@/utils/table-sort";

interface SawingCategoryViewProps {
  records: FactoryRecords;
}

type SawingSortKey = NonNullable<SawingMachineTableParams["sort"]>;

function sortColumn(sort: TableSort | null): SawingMachineTableParams["sort"] {
  return sort ? (sort.id as SawingSortKey) : null;
}

function sortDirection(sort: TableSort | null): SawingMachineTableParams["dir"] {
  if (sort === null) {
    return null;
  }
  return sort.direction === "ascending" ? "asc" : "desc";
}

function sawingParams(filters: TableFilters, sort: TableSort | null): SawingMachineTableParams {
  return {
    dir: sortDirection(sort),
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q: filters.search.trim(),
    sort: sortColumn(sort),
  };
}

function useSawingMasterTable(
  userId: string,
  filters: TableFilters,
  sort: TableSort | null
): MasterTableRead {
  const query = useSawingMachineTable(userId, sawingParams(filters, sort));
  const rows = useMemo(() => query.data?.rows.map(sawingMachineToMasterRecord) ?? [], [query.data]);
  return useMemo(
    () => ({
      data: query.data === undefined ? undefined : { rows, total: query.data.total },
      error: query.error,
      isPending: query.isPending,
      isPlaceholderData: query.isPlaceholderData,
      refetch: query.refetch,
    }),
    [query.data, query.error, query.isPending, query.isPlaceholderData, query.refetch, rows]
  );
}

/** The sawing machines master page over the paged server read. */
export function SawingCategoryView({ records }: SawingCategoryViewProps) {
  return (
    <PagedMasterCategoryView category="sawing" records={records} useTable={useSawingMasterTable} />
  );
}
