import type { PageSize } from "@/lib/factory/data";

interface QuarryColour {
  id: string;
  name: string;
  sortOrder: number;
}

export interface QuarryUsage {
  /** Block years that already have an allocated serial series. */
  allocatedYears: number[];
  /** Colour ids referenced by purchases. */
  colourIds: string[];
  /** True when a purchase or an allocated block year references the quarry. */
  used: boolean;
}

export interface Quarry {
  abbreviation: string;
  colours: QuarryColour[];
  id: string;
  name: string;
  openingBlockNumber: number | null;
  openingBlockYear: number | null;
  usage: QuarryUsage;
  version: number;
}

/** One page of the quarry master table: the row's fields, flags and the settled total. */
export interface QuarryTablePage {
  rows: Quarry[];
  /** Every quarry matching the search, across all pages. */
  total: number;
}

export interface QuarryTableParams {
  dir: "asc" | "desc" | null;
  page: number;
  pageSize: PageSize;
  q: string;
  /** The table's sortable columns: both names, the numbering pair and the colours. */
  sort: "name" | "abbreviation" | "openingBlockNumber" | "openingBlockYear" | "colours" | null;
}

export type { QuarryInput } from "@/lib/validations/quarry";
