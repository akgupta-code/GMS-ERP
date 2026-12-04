import type { RecordSection } from "@/lib/factory/record-sections";
import type { MasterCategory } from "@/lib/masters/master-data";

/** A module's search covers, shown by the search box's `?` button. */
export interface SearchHelpEntry {
  fields: readonly SearchHelpField[];
  label: string;
  rules: readonly string[];
}

export interface SearchHelpField {
  /** Hidden from employees, like the admin-only columns. */
  adminOnly?: boolean;
  label: string;
}

export const MATCHING_RULES = [
  "Every word must match somewhere in the row; words can match different fields.",
  "Case does not matter, and partial text matches.",
  "Single letters are ignored when other words are typed.",
] as const;

export const SEARCH_HELP_RULES = [
  ...MATCHING_RULES,
  "Codes work with or without # and leading zeros.",
  "Dates are matched as YYYY-MM-DD.",
  "Press Enter or Search to search; it combines with filters.",
] as const;

export const MASTER_SEARCH_HELP_RULES = [...MATCHING_RULES, "Search applies as you type."] as const;

/** The day book feed's and History's search. The administrator-only accounting note is never searched, so it is not listed. */
export const DAYBOOK_SEARCH_HELP: SearchHelpEntry = {
  fields: [
    { label: "Entry code (DBK-)" },
    { label: "Particulars" },
    { label: "Description" },
    { label: "Author" },
    { label: "Type" },
  ],
  label: "day book entries",
  rules: [
    ...MATCHING_RULES,
    "Codes work with or without DBK-.",
    "Press Enter or Search to search; it combines with filters.",
  ],
};

/** The record tables' search help, keyed by record section; dispatches has no table of its own. */
export const RECORD_SEARCH_HELP: Partial<Record<RecordSection | "scrap-history", SearchHelpEntry>> =
  {
    blocks: {
      fields: [
        { label: "Block code" },
        { label: "Purchase number (PUR-)" },
        { label: "Quarry" },
        { label: "Colour" },
        { label: "Pricing method" },
        { label: "Marked on" },
        { label: "Notes" },
        { label: "Billed quantity" },
        { adminOnly: true, label: "Price" },
      ],
      label: "block purchases",
      rules: SEARCH_HELP_RULES,
    },
    bookings: {
      fields: [
        { label: "Booking number (BKG-)" },
        { label: "Customer" },
        { label: "Lot reference and name" },
        { label: "Slab codes" },
        { label: "Colour" },
        { label: "Quarry" },
        { label: "Booked on" },
        { label: "Unit" },
        { label: "Notes" },
      ],
      label: "bookings",
      rules: SEARCH_HELP_RULES,
    },
    lots: {
      fields: [
        { label: "Lot number (LOT-)" },
        { label: "Lot name" },
        { label: "Slab codes" },
        { label: "Colour" },
        { label: "Quarry" },
        { label: "Created on" },
        { label: "Notes" },
        { label: "Quoted price" },
      ],
      label: "lots",
      rules: SEARCH_HELP_RULES,
    },
    pieces: {
      fields: [
        { label: "Dressing number (DRS-)" },
        { label: "Block or piece code" },
        { label: "Colour" },
        { label: "Quarry" },
        { label: "Machine" },
        { label: "Dressed at" },
        { label: "Notes" },
      ],
      label: "dressing",
      rules: SEARCH_HELP_RULES,
    },
    processing: {
      fields: [
        { label: "Processing number (PRC-)" },
        { label: "Slab codes" },
        { label: "Colour" },
        { label: "Quarry" },
        { label: "Process stage" },
        { label: "Machine" },
        { label: "Started on" },
        { label: "Notes" },
      ],
      label: "processing",
      rules: SEARCH_HELP_RULES,
    },
    receiving: {
      fields: [
        { label: "Receipt number (RCV-)" },
        { label: "Block codes" },
        { label: "Colour" },
        { label: "Source quarry" },
        { label: "Carrier" },
        { label: "Received at" },
        { label: "Notes" },
        { adminOnly: true, label: "Transport charge" },
      ],
      label: "blocks received",
      rules: SEARCH_HELP_RULES,
    },
    sales: {
      fields: [
        { label: "Sale number (SAL-)" },
        { label: "Booking number (BKG-)" },
        { label: "Lot codes" },
        { label: "Slab codes" },
        { label: "Buyer" },
        { label: "Colour" },
        { label: "Quarry" },
        { label: "Booked and dispatched dates" },
        { label: "Unit" },
        { label: "Notes" },
        { adminOnly: true, label: "Price" },
      ],
      label: "sales",
      rules: SEARCH_HELP_RULES,
    },
    sawing: {
      fields: [
        { label: "Sawing number (SAW-)" },
        { label: "Piece code" },
        { label: "Colour" },
        { label: "Quarry" },
        { label: "Machine" },
        { label: "Slab count" },
        { label: "Thickness" },
        { label: "Kerf" },
        { label: "Length" },
        { label: "Height" },
        { label: "Sawing IN / OUT" },
        { label: "Notes" },
        { adminOnly: true, label: "Rate" },
      ],
      label: "sawing",
      rules: SEARCH_HELP_RULES,
    },
    "scrap-history": {
      fields: [
        { label: "Scrap number (SCR-)" },
        { label: "Slab codes" },
        { label: "Lot codes" },
        { label: "Processing number (PRC-)" },
        { label: "Stage" },
        { label: "Colour" },
        { label: "Quarry" },
        { label: "Reason" },
        { label: "Date" },
      ],
      label: "scrap history",
      rules: SEARCH_HELP_RULES,
    },
    slabs: {
      fields: [
        { label: "Slab code" },
        { label: "Piece code" },
        { label: "Sawing number (SAW-)" },
        { label: "Lot code" },
        { label: "Quarry" },
        { label: "Colour" },
        { label: "Stage" },
        { label: "Thickness" },
        { label: "Length" },
        { label: "Height" },
        { label: "Created on" },
        { label: "Notes" },
        { adminOnly: true, label: "Cost" },
      ],
      label: "slabs",
      rules: SEARCH_HELP_RULES,
    },
  };

/** The master lists' search help, keyed by master category; contractors has its own page. */
export const MASTER_SEARCH_HELP: Partial<Record<MasterCategory, SearchHelpEntry>> = {
  carriers: {
    fields: [{ label: "Name" }],
    label: "carriers",
    rules: SEARCH_HELP_RULES,
  },
  customers: {
    fields: [
      { label: "Name" },
      { label: "Customer type" },
      { label: "Agency name" },
      { label: "Contact persons / phones" },
    ],
    label: "customers",
    rules: SEARCH_HELP_RULES,
  },
  dressing: {
    fields: [{ label: "Name" }, { label: "Cost / cut (₹)" }],
    label: "dressing machines",
    rules: SEARCH_HELP_RULES,
  },
  processing: {
    fields: [{ label: "Name" }],
    label: "processing lines",
    rules: SEARCH_HELP_RULES,
  },
  quarries: {
    fields: [
      { label: "Name" },
      { label: "Block code" },
      { label: "Block sequence" },
      { label: "Opening marking year" },
      { label: "Colours" },
    ],
    label: "quarries",
    rules: SEARCH_HELP_RULES,
  },
  sawing: {
    fields: [{ label: "Name" }, { label: "Cost / sq. ft. (₹)" }],
    label: "sawing machines",
    rules: SEARCH_HELP_RULES,
  },
  stock: {
    fields: [
      { label: "Consumable type" },
      { label: "Name / quality" },
      { label: "Work unit" },
      { label: "Cost / sq. ft. (₹)" },
    ],
    label: "consumables",
    rules: SEARCH_HELP_RULES,
  },
  transport: {
    fields: [{ label: "Carrier" }, { label: "Quarry" }, { label: "Delivery charge (₹ / trip)" }],
    label: "transport rates",
    rules: SEARCH_HELP_RULES,
  },
};
