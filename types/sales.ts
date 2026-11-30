import type { PageSize } from "@/lib/factory/data";

/** The sortable columns of the sales table; each cycles ascending, descending, unsorted. */
export type SaleSortKey = "date" | "id" | "material" | "party";

export type SaleSortDirection = "asc" | "desc";

/**
 * One row of the paged sales read. The server resolves the sale's first-slab colour, its booking,
 * sold slabs and derived amounts, so the page render never walks the bookings or dispatch items.
 */
export interface SaleTableRow {
  /** Summed actual area in sq. ft. as floating-point text; `Number()` restores the browser's double. */
  actualSqft: string;
  /** Summed billed area in sq. ft., same shape. */
  billedSqft: string;
  /** The booking this sale belongs to, `BKG-n`. */
  bookingCode: string;
  /** `(billed − actual) ÷ actual × 100`, the display's difference percentage, same shape. */
  difference: string;
  /** `SAL-n`, the record id the row actions and the details sheet address. */
  id: string;
  /** The number of sold slabs across every load. */
  itemCount: number;
  /** The distinct `LOT-n` codes in dispatch line order. */
  lotCodes: string[];
  /** The first sold slab's colour in global slab order, else `Mixed granite`. */
  material: string;
  /** Sale value less the frozen allocated cost, floating-point text; null for a non-admin reader. */
  net: string | null;
  /** The booking's buyer. */
  party: string;
  /** The billed-weighted average rate, floating-point text; null for a non-admin reader. */
  price: string | null;
  /** Summed billed area × the frozen rate, floating-point text; null for a non-admin reader. */
  revenue: string | null;
  /** The sale's dispatch date, `YYYY-MM-DD`. */
  soldOn: string;
}

/** One page of the sales register: the rows and the count after every filter. */
export interface SaleTablePage {
  rows: SaleTableRow[];
  total: number;
}

export interface SaleTableParams {
  /** Set exactly when `sort` is. */
  dir: SaleSortDirection | null;
  facets: {
    /** The booking reference text filter, `SAL-n → BKG-n`. */
    booking: string[];
    colour: string[];
    customer: string[];
    quarry: string[];
  };
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  sort: SaleSortKey | null;
  to: string | null;
}

export interface SaleFilterOptions {
  colours: string[];
  customers: string[];
  quarries: string[];
}
