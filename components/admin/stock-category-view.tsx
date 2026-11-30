"use client";

import { useMemo } from "react";
import {
  type MasterTableRead,
  PagedMasterCategoryView,
} from "@/components/admin/paged-master-category-view";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { consumableToMasterRecord } from "@/lib/mappers/master-consumable";
import { useConsumableTable } from "@/queries/consumables/use-consumable-table";
import type { ConsumableTableParams } from "@/types/consumable";
import type { TableFilters } from "@/types/record-table";
import type { TableSort } from "@/utils/table-sort";

interface StockCategoryViewProps {
  records: FactoryRecords;
}

type StockSortKey = NonNullable<ConsumableTableParams["sort"]>;

function sortColumn(sort: TableSort | null): ConsumableTableParams["sort"] {
  return sort ? (sort.id as StockSortKey) : null;
}

function sortDirection(sort: TableSort | null): ConsumableTableParams["dir"] {
  if (sort === null) {
    return null;
  }
  return sort.direction === "ascending" ? "asc" : "desc";
}

function stockParams(filters: TableFilters, sort: TableSort | null): ConsumableTableParams {
  return {
    dir: sortDirection(sort),
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q: filters.search.trim(),
    sort: sortColumn(sort),
  };
}

function useStockMasterTable(
  userId: string,
  filters: TableFilters,
  sort: TableSort | null
): MasterTableRead {
  const query = useConsumableTable(userId, stockParams(filters, sort));
  const rows = useMemo(() => query.data?.rows.map(consumableToMasterRecord) ?? [], [query.data]);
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

/** The consumables master page over the paged server read. */
export function StockCategoryView({ records }: StockCategoryViewProps) {
  return (
    <PagedMasterCategoryView category="stock" records={records} useTable={useStockMasterTable} />
  );
}
