"use client";

import { useMemo } from "react";
import {
  type MasterTableRead,
  PagedMasterCategoryView,
} from "@/components/admin/paged-master-category-view";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { quarryToMasterRecord } from "@/lib/mappers/master-quarry";
import { useQuarryTable } from "@/queries/quarries/use-quarry-table";
import type { QuarryTableParams } from "@/types/quarry";
import type { TableFilters } from "@/types/record-table";
import type { TableSort } from "@/utils/table-sort";

interface QuarryCategoryViewProps {
  records: FactoryRecords;
}

type QuarrySortKey = NonNullable<QuarryTableParams["sort"]>;

function sortColumn(sort: TableSort | null): QuarryTableParams["sort"] {
  return sort ? (sort.id as QuarrySortKey) : null;
}

function sortDirection(sort: TableSort | null): QuarryTableParams["dir"] {
  if (sort === null) {
    return null;
  }
  return sort.direction === "ascending" ? "asc" : "desc";
}

function quarryParams(filters: TableFilters, sort: TableSort | null): QuarryTableParams {
  return {
    dir: sortDirection(sort),
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q: filters.search.trim(),
    sort: sortColumn(sort),
  };
}

function useQuarryMasterTable(
  userId: string,
  filters: TableFilters,
  sort: TableSort | null
): MasterTableRead {
  const query = useQuarryTable(userId, quarryParams(filters, sort));
  const rows = useMemo(() => query.data?.rows.map(quarryToMasterRecord) ?? [], [query.data]);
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

/**
 * The quarries master page over the paged server read. Usage flags, colour locks and the
 * numbering lock still come from the provider's full list, because the shared form and table
 * read them there.
 */
export function QuarryCategoryView({ records }: QuarryCategoryViewProps) {
  return (
    <PagedMasterCategoryView
      category="quarries"
      records={records}
      useTable={useQuarryMasterTable}
    />
  );
}
