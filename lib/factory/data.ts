import { FACTORY_RECORD_TIMESTAMP_KEYS } from "@/constants/factory-records";
import { formatCompactDisplayDateTime, formatDisplayDateTime } from "@/utils/format-date";

export const factorySections = [
  "blocks",
  "receiving",
  "pieces",
  "sawing",
  "processing",
  "lots",
  "sales",
  "slabs",
] as const;
export type FactorySectionId = (typeof factorySections)[number];
export type RecordView = "table" | "form" | "edit";
export type RecordStatus =
  | "Booked"
  | "Partially dispatched"
  | "Awaiting approval"
  | "Cancelled"
  | "Dispatched"
  | "Marked"
  | "Received"
  | "In lot"
  | "Available"
  | "Empty"
  | "Reserved"
  | "Sold"
  | "Scrapped"
  | "Processing"
  | "Queued"
  | "In progress"
  | "Complete";

export interface FactoryRecord {
  /** A block record's position in its purchase, the second half of the block list's order. */
  blockPosition?: number;
  date: string;
  id: string;
  material: string;
  notes?: string;
  operation?: import("@/lib/factory/factory-operations").FactoryDraft;
  party: string;
  quantity: string;
  related: string;
  /** What this row's actions, sheet and phone list read instead of the provider's record set. */
  rowData?: import("@/types/record-rows").RecordRowData;
  status?: RecordStatus;
}

export const sectionConfig = {
  blocks: {
    dateLabel: "Marked on",
    description:
      "Enter purchase details once, then add blocks with agreed pricing and billed CBM quantities. Measure actual dimensions at receiving.",
    idLabel: "Block code",
    label: "Block Purchases",
    partyLabel: "Quarry",
    quantityLabel: "Billed quantity (m³)",
    quantitySingular: "billed quantity (m³)",
    relatedLabel: "Pricing method",
    singular: "Block purchase",
    statuses: ["Marked", "Received", "In lot", "Sold", "Scrapped"],
  },
  lots: {
    dateLabel: "Created on",
    description: "Slabs grouped together and ready for sale.",
    idLabel: "Lot reference",
    label: "Inventory",
    partyLabel: "Yard location",
    quantityLabel: "Slabs",
    quantitySingular: "slab",
    relatedLabel: "Sale reference",
    singular: "Lot",
    statuses: ["Available", "Reserved", "Sold", "Scrapped", "Empty"],
  },
  pieces: {
    dateLabel: "Dressed at",
    description: "Dress received blocks or unsawn pieces.",
    idLabel: "Dressing reference",
    label: "Dressing",
    partyLabel: "Input block / piece",
    quantityLabel: "Pieces",
    quantitySingular: "piece",
    relatedLabel: "Machines",
    singular: "Dressing entry",
    statuses: [],
  },
  processing: {
    dateLabel: "Started on",
    description:
      "Grinding → curing → polishing, with stage-specific consumables and area-based costing.",
    idLabel: "Job reference",
    label: "Processing",
    partyLabel: "Process stage",
    quantityLabel: "Slabs",
    quantitySingular: "slab",
    relatedLabel: "Sawing job",
    singular: "Processing job",
    statuses: [],
  },
  receiving: {
    dateLabel: "Received at",
    description:
      "Receive purchased blocks, record each block's actual dimensions, and apply the carrier–quarry transport tariff.",
    idLabel: "Receipt reference",
    label: "Blocks Received",
    partyLabel: "Carrier",
    quantityLabel: "Blocks",
    quantitySingular: "block",
    relatedLabel: "Source quarry",
    singular: "Receipt",
    statuses: [],
  },
  sales: {
    dateLabel: "Dispatched on",
    description:
      "Each dispatch records a sale for the slabs collected. Start a sale booking from Inventory.",
    idLabel: "Sale reference",
    label: "Sales",
    partyLabel: "Buyer",
    quantityLabel: "Pieces",
    quantitySingular: "piece",
    relatedLabel: "Lot reference",
    singular: "Sale",
    statuses: [],
  },
  sawing: {
    dateLabel: "Sawing IN",
    description:
      "Turn dressed pieces into uniquely identified slabs. Track output, duration, and cost.",
    idLabel: "Job reference",
    label: "Sawing",
    partyLabel: "Machine",
    quantityLabel: "Slabs",
    quantitySingular: "slab",
    relatedLabel: "Source piece",
    singular: "Sawing job",
    statuses: [],
  },
  slabs: {
    dateLabel: "Created on",
    description: "Track slab stock, processing, and sales in one register.",
    idLabel: "Slab reference",
    label: "Slab Register",
    partyLabel: "Rack location",
    quantityLabel: "Slabs",
    quantitySingular: "slab",
    relatedLabel: "Processing job",
    singular: "Slab",
    statuses: ["In lot", "Reserved", "Processing", "Sold", "Scrapped"],
  },
} as const;

export const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 20;

export function parsePageNumber(value: unknown, totalPages: number): number | null {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  const page = Number(value);
  if (!Number.isInteger(page) || page < 1 || page > totalPages) {
    return null;
  }
  return page;
}

export function formatFactoryRecordDate(section: FactorySectionId, record: FactoryRecord) {
  return formatCompactDisplayDateTime(getFactoryRecordTimestamp(section, record));
}

export function formatFactoryRecordDateFull(section: FactorySectionId, record: FactoryRecord) {
  return formatDisplayDateTime(getFactoryRecordTimestamp(section, record));
}

function getFactoryRecordTimestamp(section: FactorySectionId, record: FactoryRecord) {
  const timestampKey = FACTORY_RECORD_TIMESTAMP_KEYS[section];
  const timestamp = timestampKey ? record.operation?.values[timestampKey] : undefined;
  return timestamp || record.date;
}
