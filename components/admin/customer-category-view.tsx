"use client";

import { useMemo } from "react";
import {
  type MasterTableRead,
  PagedMasterCategoryView,
} from "@/components/admin/paged-master-category-view";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { customerToMasterRecord } from "@/lib/mappers/master-customer";
import { useCustomerTable } from "@/queries/customers/use-customer-table";
import type { CustomerTableParams } from "@/types/customer";
import type { TableFilters } from "@/types/record-table";
import type { TableSort } from "@/utils/table-sort";

interface CustomerCategoryViewProps {
  records: FactoryRecords;
}

type CustomerSortKey = NonNullable<CustomerTableParams["sort"]>;

function sortColumn(sort: TableSort | null): CustomerTableParams["sort"] {
  return sort ? (sort.id as CustomerSortKey) : null;
}

function sortDirection(sort: TableSort | null): CustomerTableParams["dir"] {
  if (sort === null) {
    return null;
  }
  return sort.direction === "ascending" ? "asc" : "desc";
}

function customerParams(filters: TableFilters, sort: TableSort | null): CustomerTableParams {
  return {
    dir: sortDirection(sort),
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q: filters.search.trim(),
    sort: sortColumn(sort),
  };
}

function useCustomerMasterTable(
  userId: string,
  filters: TableFilters,
  sort: TableSort | null
): MasterTableRead {
  const query = useCustomerTable(userId, customerParams(filters, sort));
  const rows = useMemo(() => query.data?.rows.map(customerToMasterRecord) ?? [], [query.data]);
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

/** The customers master page over the paged server read. */
export function CustomerCategoryView({ records }: CustomerCategoryViewProps) {
  return (
    <PagedMasterCategoryView
      category="customers"
      records={records}
      useTable={useCustomerMasterTable}
    />
  );
}
