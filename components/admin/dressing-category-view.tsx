"use client";

import { useMemo } from "react";
import {
  type MasterTableRead,
  PagedMasterCategoryView,
} from "@/components/admin/paged-master-category-view";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { dressingMachineToMasterRecord } from "@/lib/mappers/master-dressing-machine";
import { useDressingMachineTable } from "@/queries/dressing-machines/use-dressing-machine-table";
import type { DressingMachineTableParams } from "@/types/dressing-machine";
import type { TableFilters } from "@/types/record-table";
import type { TableSort } from "@/utils/table-sort";

interface DressingCategoryViewProps {
  records: FactoryRecords;
}

type DressingSortKey = NonNullable<DressingMachineTableParams["sort"]>;

function sortColumn(sort: TableSort | null): DressingMachineTableParams["sort"] {
  return sort ? (sort.id as DressingSortKey) : null;
}

function sortDirection(sort: TableSort | null): DressingMachineTableParams["dir"] {
  if (sort === null) {
    return null;
  }
  return sort.direction === "ascending" ? "asc" : "desc";
}

function dressingParams(filters: TableFilters, sort: TableSort | null): DressingMachineTableParams {
  return {
    dir: sortDirection(sort),
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q: filters.search.trim(),
    sort: sortColumn(sort),
  };
}

function useDressingMasterTable(
  userId: string,
  filters: TableFilters,
  sort: TableSort | null
): MasterTableRead {
  const query = useDressingMachineTable(userId, dressingParams(filters, sort));
  const rows = useMemo(
    () => query.data?.rows.map(dressingMachineToMasterRecord) ?? [],
    [query.data]
  );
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

/** The dressing machines master page over the paged server read. */
export function DressingCategoryView({ records }: DressingCategoryViewProps) {
  return (
    <PagedMasterCategoryView
      category="dressing"
      records={records}
      useTable={useDressingMasterTable}
    />
  );
}
