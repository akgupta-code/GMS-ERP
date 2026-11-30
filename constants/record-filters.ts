import type { OperationalFilterSection, RecordFacetKey } from "@/types/record-filters";

export const RECORD_FACET_LABELS: Record<RecordFacetKey, string> = {
  available: "Has available slabs",
  booking: "Booking reference",
  carrier: "Carrier",
  colour: "Colour",
  consumable: "Consumable used",
  customer: "Customer",
  hasScrap: "Scrap recorded",
  inputType: "Input type",
  machine: "Machine",
  measurement: "Measurement",
  outputVariance: "Output variance",
  pricing: "Pricing",
  quarry: "Source quarry",
  quotedPrice: "Quoted price",
  recordedBy: "Recorded by",
  stage: "Process type",
  unit: "Pricing method",
};

export const RECORD_SECTION_FACETS: Record<OperationalFilterSection, readonly RecordFacetKey[]> = {
  blocks: ["quarry", "colour", "unit"],
  bookings: ["quarry", "colour", "customer", "pricing"],
  dispatches: ["quarry", "colour", "customer", "pricing"],
  lots: ["quarry", "colour", "available", "quotedPrice"],
  pieces: ["quarry", "colour", "machine", "inputType"],
  processing: ["quarry", "colour", "stage", "machine", "consumable", "hasScrap"],
  receiving: ["quarry", "colour", "carrier", "measurement"],
  sales: ["quarry", "colour", "customer", "booking"],
  sawing: ["quarry", "colour", "machine", "outputVariance"],
  "scrap-history": ["quarry", "colour", "stage", "recordedBy"],
  "scrap-stock": ["colour", "quarry"],
  slabs: ["colour", "quarry", "stage"],
};

export const RECORD_CODE_FACETS: readonly RecordFacetKey[] = ["booking"];
export const RECORD_ADMIN_FACETS: readonly RecordFacetKey[] = ["pricing", "quotedPrice"];
/**
 * The facets whose values are a closed vocabulary: the read returns the whole set in the order the
 * app means it (the factory's stage order, not alphabetical), so the sheet keeps that order.
 */
export const RECORD_ORDERED_FACETS: readonly RecordFacetKey[] = [
  "available",
  "hasScrap",
  "inputType",
  "measurement",
  "outputVariance",
  "pricing",
  "quotedPrice",
  "recordedBy",
  "stage",
  "unit",
];
export const RECORD_DIMENSION_FILTERS = [
  { label: "Length (in)", max: "lengthMax", min: "lengthMin" },
  { label: "Height (in)", max: "heightMax", min: "heightMin" },
] as const;

export const RECORD_FACET_VALUE_LABELS: Partial<Record<RecordFacetKey, Record<string, string>>> = {
  available: { no: "No", yes: "Yes" },
  hasScrap: { no: "No", yes: "Yes" },
  inputType: { block: "Block", piece: "Previously dressed piece" },
  measurement: { complete: "Complete", pending: "Pending" },
  outputVariance: { above: "Above ideal", below: "Below ideal", matches: "Matches ideal" },
  pricing: { complete: "Complete", pending: "Pending" },
  quotedPrice: { missing: "Missing", set: "Set" },
  recordedBy: { admin: "Admin", employee: "Employee" },
};
