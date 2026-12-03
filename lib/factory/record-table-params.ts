import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import type { BlockPurchaseTableParams } from "@/types/block-purchases";
import type { DressingTableParams } from "@/types/dressing";
import type { LotTableParams } from "@/types/lots";
import type { ProcessingTableParams } from "@/types/processing";
import type { ReceiptTableParams } from "@/types/receipt";
import type { TableFilters } from "@/types/record-table";
import type { SaleBookingTableParams, SaleBookingTableSortKey } from "@/types/sale-bookings";
import type { SaleSortDirection, SaleSortKey, SaleTableParams } from "@/types/sales";
import type { SawingTableParams } from "@/types/sawing";
import type { SlabTableParams } from "@/types/slabs";
import type { TableSort } from "@/utils/table-sort";

const ACTIVE_BOOKING_STATUSES = ["Booked", "Partially dispatched", "Awaiting approval"] as const;

function sortDirection(sort: TableSort | null): "asc" | "desc" | null {
  if (sort === null) return null;
  return sort.direction === "ascending" ? "asc" : "desc";
}

function bookingStatusFacets(status: string): string[] {
  if (status === "all") return [];
  if (status === "active") return [...ACTIVE_BOOKING_STATUSES];
  return [status];
}

export function blockPurchaseTableParams(
  filters: TableFilters,
  q: string,
  sort: TableSort | null
): BlockPurchaseTableParams {
  return {
    dir: sortDirection(sort),
    facets: {
      colour: filters.facets?.colour ?? [],
      quarry: filters.facets?.quarry ?? [],
      status: filters.status === "all" ? [] : [filters.status],
      unit: filters.facets?.unit ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    sort: sort?.id ?? null,
    to: filters.to || null,
  };
}

export function receiptTableParams(filters: TableFilters, q: string): ReceiptTableParams {
  return {
    facets: {
      carrier: filters.facets?.carrier ?? [],
      colour: filters.facets?.colour ?? [],
      measurement: filters.facets?.measurement ?? [],
      quarry: filters.facets?.quarry ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    to: filters.to || null,
  };
}

export function dressingTableParams(filters: TableFilters, q: string): DressingTableParams {
  return {
    facets: {
      colour: filters.facets?.colour ?? [],
      inputType: filters.facets?.inputType ?? [],
      machine: filters.facets?.machine ?? [],
      quarry: filters.facets?.quarry ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    to: filters.to || null,
  };
}

export function sawingTableParams(filters: TableFilters, q: string): SawingTableParams {
  return {
    facets: {
      colour: filters.facets?.colour ?? [],
      machine: filters.facets?.machine ?? [],
      outputVariance: filters.facets?.outputVariance ?? [],
      quarry: filters.facets?.quarry ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    to: filters.to || null,
  };
}

export function lotTableParams(filters: TableFilters, q: string): LotTableParams {
  return {
    facets: {
      available: filters.facets?.available ?? [],
      colour: filters.facets?.colour ?? [],
      quarry: filters.facets?.quarry ?? [],
      quotedPrice: filters.facets?.quotedPrice ?? [],
      status: filters.status === "all" ? [] : [filters.status],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    ranges: {
      heightMax: filters.heightMax || null,
      heightMin: filters.heightMin || null,
      lengthMax: filters.lengthMax || null,
      lengthMin: filters.lengthMin || null,
    },
    to: filters.to || null,
  };
}

export function saleBookingTableParams(
  filters: TableFilters,
  q: string,
  sort: TableSort | null
): SaleBookingTableParams {
  return {
    dir: sortDirection(sort),
    facets: {
      colour: filters.facets?.colour ?? [],
      customer: filters.facets?.customer ?? [],
      pricing: filters.facets?.pricing ?? [],
      quarry: filters.facets?.quarry ?? [],
      status: bookingStatusFacets(filters.status),
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    sort: sort === null ? null : (sort.id as SaleBookingTableSortKey),
    to: filters.to || null,
  };
}

function saleSort(sort: TableSort | null): {
  dir: SaleSortDirection | null;
  key: SaleSortKey | null;
} {
  if (!sort) return { dir: null, key: null };
  const dir: SaleSortDirection = sort.direction === "ascending" ? "asc" : "desc";
  if (sort.id === "date" || sort.id === "id" || sort.id === "material" || sort.id === "party") {
    return { dir, key: sort.id };
  }
  return { dir: null, key: null };
}

export function saleTableParams(
  filters: TableFilters,
  q: string,
  sort: TableSort | null
): SaleTableParams {
  const sorted = saleSort(sort);
  return {
    dir: sorted.dir,
    facets: {
      booking: filters.facets?.booking ?? [],
      colour: filters.facets?.colour ?? [],
      customer: filters.facets?.customer ?? [],
      quarry: filters.facets?.quarry ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    sort: sorted.key,
    to: filters.to || null,
  };
}

export function slabTableParams(filters: TableFilters, q: string): SlabTableParams {
  return {
    facets: {
      colour: filters.facets?.colour ?? [],
      quarry: filters.facets?.quarry ?? [],
      stage: filters.facets?.stage ?? [],
      status: filters.status === "all" ? [] : [filters.status],
    },
    from: filters.from || null,
    heightMax: filters.heightMax ?? "",
    heightMin: filters.heightMin ?? "",
    lengthMax: filters.lengthMax ?? "",
    lengthMin: filters.lengthMin ?? "",
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    to: filters.to || null,
  };
}

export function processingTableParams(filters: TableFilters, q: string): ProcessingTableParams {
  return {
    facets: {
      colour: filters.facets?.colour ?? [],
      consumable: filters.facets?.consumable ?? [],
      hasScrap: filters.facets?.hasScrap ?? [],
      machine: filters.facets?.machine ?? [],
      quarry: filters.facets?.quarry ?? [],
      stage: filters.facets?.stage ?? [],
    },
    from: filters.from || null,
    page: filters.page,
    pageSize: filters.pageSize ?? DEFAULT_PAGE_SIZE,
    q,
    to: filters.to || null,
  };
}
