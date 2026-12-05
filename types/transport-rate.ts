import type { PageSize } from "@/lib/factory/data";

export interface TransportRateUsage {
  /** True when a receipt was taken with this carrier and quarry pair. */
  used: boolean;
}

export interface TransportRate {
  carrierId: string;
  /** The joined carrier name, so a row names the pair without reading the carrier list. */
  carrierName: string;
  id: string;
  quarryId: string;
  /** The joined quarry name, so a row names the pair without reading the quarry list. */
  quarryName: string;
  /** Exact decimal text, as the shared currency formatter expects. */
  rate: string;
  usage: TransportRateUsage;
  version: number;
}

/** One page of the transport rate master table: the row's fields and the settled total. */
export interface TransportRateTablePage {
  rows: TransportRate[];
  /** Every rate matching the search, across all pages. */
  total: number;
}

export interface TransportRateTableParams {
  dir: "asc" | "desc" | null;
  page: number;
  pageSize: PageSize;
  q: string;
  /** The table's sortable columns: the carrier, the quarry and the charge. */
  sort: "carrierId" | "quarryId" | "rate" | null;
}

export type { TransportRateEditInput, TransportRateInput } from "@/lib/validations/transport-rate";
