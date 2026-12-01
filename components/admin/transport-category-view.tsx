"use client";

import { useMemo } from "react";
import {
  type MasterTableRead,
  PagedMasterCategoryView,
} from "@/components/admin/paged-master-category-view";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import { transportRateToMasterRecord } from "@/lib/mappers/master-transport-rate";
import { useTransportRateTable } from "@/queries/transport-rates/use-transport-rate-table";
import type { TableFilters } from "@/types/record-table";
import type { TransportRateTableParams } from "@/types/transport-rate";
import type { TableSort } from "@/utils/table-sort";

const SORT_IDS = ["carrierId", "quarryId", "rate"] as const satisfies readonly NonNullable<
  TransportRateTableParams["sort"]
>[];

type TransportSortKey = NonNullable<TransportRateTableParams["sort"]>;

function sortColumn(sort: TableSort | null): TransportRateTableParams["sort"] {
  return sort ? (sort.id as TransportSortKey) : null;
}

function sortDirection(sort: TableSort | null): TransportRateTableParams["dir"] {
  if (sort === null) {
    return null;
  }
  return sort.direction === "ascending" ? "asc" : "desc";
}

function transportParams(filters: TableFilters, sort: TableSort | null): TransportRateTableParams {
  return {
    dir: sortDirection(sort),
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q: filters.search.trim(),
    sort: sortColumn(sort),
  };
}

function useTransportMasterTable(
  userId: string,
  filters: TableFilters,
  sort: TableSort | null
): MasterTableRead {
  const query = useTransportRateTable(userId, transportParams(filters, sort));
  const rows = useMemo(() => query.data?.rows.map(transportRateToMasterRecord) ?? [], [query.data]);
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

/** The transport rates master page over the paged server read. */
export function TransportCategoryView() {
  return (
    <PagedMasterCategoryView
      category="transport"
      sortIds={SORT_IDS}
      useTable={useTransportMasterTable}
    />
  );
}
