"use client";

import { useMemo } from "react";
import {
  type MasterTableRead,
  PagedMasterCategoryView,
} from "@/components/admin/paged-master-category-view";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import { carrierToMasterRecord } from "@/lib/mappers/master-carrier";
import { useCarrierTable } from "@/queries/carriers/use-carrier-table";
import type { CarrierTableParams } from "@/types/carrier";
import type { TableFilters } from "@/types/record-table";
import type { TableSort } from "@/utils/table-sort";

const SORT_IDS = ["name"] as const satisfies readonly NonNullable<CarrierTableParams["sort"]>[];

function sortDirection(sort: TableSort | null): CarrierTableParams["dir"] {
  if (sort === null) {
    return null;
  }
  return sort.direction === "ascending" ? "asc" : "desc";
}

function carrierParams(filters: TableFilters, sort: TableSort | null): CarrierTableParams {
  return {
    dir: sortDirection(sort),
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q: filters.search.trim(),
    sort: sort ? "name" : null,
  };
}

function useCarrierMasterTable(
  userId: string,
  filters: TableFilters,
  sort: TableSort | null
): MasterTableRead {
  const query = useCarrierTable(userId, carrierParams(filters, sort));
  const rows = useMemo(() => query.data?.rows.map(carrierToMasterRecord) ?? [], [query.data]);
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

/** The carriers master page over the paged server read. */
export function CarrierCategoryView() {
  return (
    <PagedMasterCategoryView
      category="carriers"
      sortIds={SORT_IDS}
      useTable={useCarrierMasterTable}
    />
  );
}
