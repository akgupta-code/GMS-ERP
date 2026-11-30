"use client";

import { useMemo } from "react";
import {
  type MasterTableRead,
  PagedMasterCategoryView,
} from "@/components/admin/paged-master-category-view";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { processingLineToMasterRecord } from "@/lib/mappers/master-processing-line";
import { useProcessingLineTable } from "@/queries/processing-lines/use-processing-line-table";
import type { ProcessingLineTableParams } from "@/types/processing-line";
import type { TableFilters } from "@/types/record-table";
import type { TableSort } from "@/utils/table-sort";

interface ProcessingCategoryViewProps {
  records: FactoryRecords;
}

function sortDirection(sort: TableSort | null): ProcessingLineTableParams["dir"] {
  if (sort === null) {
    return null;
  }
  return sort.direction === "ascending" ? "asc" : "desc";
}

function processingParams(
  filters: TableFilters,
  sort: TableSort | null
): ProcessingLineTableParams {
  return {
    dir: sortDirection(sort),
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q: filters.search.trim(),
    sort: sort ? "name" : null,
  };
}

function useProcessingMasterTable(
  userId: string,
  filters: TableFilters,
  sort: TableSort | null
): MasterTableRead {
  const query = useProcessingLineTable(userId, processingParams(filters, sort));
  const rows = useMemo(
    () => query.data?.rows.map(processingLineToMasterRecord) ?? [],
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

/** The processing lines master page over the paged server read. */
export function ProcessingCategoryView({ records }: ProcessingCategoryViewProps) {
  return (
    <PagedMasterCategoryView
      category="processing"
      records={records}
      useTable={useProcessingMasterTable}
    />
  );
}
