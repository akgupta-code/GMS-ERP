import type { PageSize } from "@/lib/factory/data";

export interface CarrierUsage {
  /** True when a transport rate or a receipt references the carrier. */
  used: boolean;
}

export interface Carrier {
  id: string;
  name: string;
  usage: CarrierUsage;
  version: number;
}

/** One page of the carriers master table: the row's fields and the settled total. */
export interface CarrierTablePage {
  rows: Carrier[];
  /** Every carrier matching the search, across all pages. */
  total: number;
}

export interface CarrierTableParams {
  dir: "asc" | "desc" | null;
  page: number;
  pageSize: PageSize;
  q: string;
  /** The only sortable column: the carrier's name. */
  sort: "name" | null;
}

export type { CarrierInput } from "@/lib/validations/carrier";
