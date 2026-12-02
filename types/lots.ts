import type { PageSize } from "@/lib/factory/data";
import type { LotImage } from "@/types/lot-image";

/** An image body is read per lot through `/api/lot-images/[lotCode]`, never inline in the list. */
/** `list_lots` derives the status; `Reserved` and `Sold` arrive with bookings and sales. */
export type LotStatus = "Available" | "Empty" | "Reserved" | "Scrapped" | "Sold";

/** One slab's frozen production admission. */
export interface LotAdmission {
  /** Frozen slab area in sq. ft. as exact decimal text. */
  areaSqft: string;
  slabCode: string;
  /** Admission date, `YYYY-MM-DD`. */
  stockedOn: string;
}

export interface Lot {
  /** Frozen admissions in membership order. */
  admissions: LotAdmission[];
  createdAt: string;
  /** True once a transfer emptied the lot; the identity, name and quote survive. */
  emptiedByTransfer: boolean;
  /** Material frozen when the lot was emptied, otherwise null. */
  emptyMaterial: string | null;
  /** Quarries frozen when the lot was emptied, otherwise null. */
  emptyQuarry: string | null;
  id: string;
  /** Number of stored images; bodies arrive from `/api/lot-images/[lotCode]`. */
  imageCount: number;
  /** Server reference, `LOT-n`. */
  lotCode: string;
  lotNumber: number;
  name: string;
  notes: string;
  /** Reference rate per sq. ft. as exact decimal text; null when unset. */
  quotedPrice: string | null;
  /** Slab codes in membership order. */
  slabCodes: string[];
  status: LotStatus;
  /** Floating local date and time, `YYYY-MM-DDTHH:MM`, like a datetime-local input. */
  stockedAt: string;
  updatedAt: string;
  version: number;
}

/** Every image of one lot, in stored position order. */
export interface LotImages {
  images: LotImage[];
  /** Server reference, `LOT-n`. */
  lotCode: string;
}

export interface LotPage {
  lots: Lot[];
  nextCursor: number | null;
}

export interface LotCreated {
  lotCode: string;
  lotId: string;
  lotNumber: number;
  version: number;
}

export type LotUpdated = LotCreated;

export interface LotSlabsAdded {
  addedCount: number;
  lotCode: string;
}

export interface LotSlabsTransferred {
  destinationCode: string;
  movedCount: number;
  sourceCode: string;
}

/**
 * One stacked line of a lot's source stock, computed by the read exactly as
 * `getInventorySourceStock` groups the member slabs.
 */
export interface LotTableGroup {
  available: number;
  /** Root block code, unformatted (`DS-3-26`). */
  blockCode: string;
  colour: string;
  /** `76.00 × 37.00 in`, the slab dimension text. */
  dimensions: string;
  quarry: string;
  reserved: number;
  sold: number;
  total: number;
}

/** One row of the paged lots read; every displayed cell is already computed by the server. */
export interface LotTableRow {
  /** `isLotFullyReserved`'s available count. */
  availableSlabs: number;
  /** Average cost per sq. ft. as exact decimal text; null for a non-admin reader. */
  averageCost: string | null;
  /** The reader is an administrator and nothing downstream uses the lot (the server's delete test). */
  canDelete: boolean;
  /** Σ member area in sq. ft., as exact decimal text. */
  cumulativeArea: string;
  groups: LotTableGroup[];
  /** `LOT-n`, the record id the row actions address. */
  id: string;
  lotId: string;
  lotNumber: number;
  /** `lotMaterial`: distinct member colours in global slab order, else the frozen material. */
  material: string;
  name: string;
  /** The lot's own notes, so the sheet and the editor read them from the row. */
  notes: string;
  /** Σ member cost in ₹, as exact decimal text; null for a non-admin reader. */
  productionCost: string | null;
  /** Reference rate per sq. ft. as exact decimal text; null when unset. */
  quotedPrice: string | null;
  /** `isLotFullyReserved`'s booking-reserved count. */
  reservedSlabs: number;
  slabCodes: string[];
  status: LotStatus;
  /** Floating local date and time, `YYYY-MM-DDTHH:MM`. */
  stockedAt: string;
  totalSlabs: number;
  /** The version a delete addresses. */
  version: number;
}

/** One page of the lots read: the rows and the count after every filter. */
export interface LotTablePage {
  rows: LotTableRow[];
  total: number;
}

export interface LotTableParams {
  facets: {
    available: string[];
    colour: string[];
    quarry: string[];
    quotedPrice: string[];
    /** The exact server status, empty for "all". */
    status: string[];
  };
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  ranges: {
    heightMax: string | null;
    heightMin: string | null;
    lengthMax: string | null;
    lengthMin: string | null;
  };
  to: string | null;
}

export interface LotFilterOptions {
  /** The availability values present, `yes` or `no`. */
  available: string[];
  colours: string[];
  quarries: string[];
  /** The quoted-price values present, `set` or `missing`; empty for an employee. */
  quotedPrices: string[];
}
