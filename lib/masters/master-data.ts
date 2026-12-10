import { QUARRY_OPENING_BLOCK_NUMBER_KEY } from "@/constants/block-numbering";
import { CONSUMABLE_TYPES, CONSUMABLE_WORK_UNITS } from "@/constants/consumables";
import {
  type CustomerContact,
  normalizeCustomerContacts,
  validateCustomerDetails,
} from "@/lib/masters/customers";
import { validateQuarryColours } from "@/lib/masters/quarry-colours";
import { masterFieldSchema, quarryPrefixSchema } from "@/lib/validations/master-data";
import type { ContractorDetails } from "@/types/contractor";
import { formatAmount } from "@/utils/format-money";

export const masterCategories = [
  "quarries",
  "carriers",
  "transport",
  "dressing",
  "sawing",
  "power",
  "processing",
  "stock",
  "customers",
  "contractors",
] as const;
export type MasterCategory = (typeof masterCategories)[number];
export interface MasterRecord {
  /** Colour ids in the same order as `colours`; absent when the read carries names only. */
  colourIds?: string[];
  colours?: string[];
  contacts?: CustomerContact[];
  contractor?: ContractorDetails;
  id: string;
  /** Display text for source fields the row's labels point at, e.g. a rate's carrier. */
  labels?: Record<string, string>;
  /** True once the quarry has issued any block, so its starting block number is locked. */
  numberingLocked?: boolean;
  /** The next scheduled rate after today, when the master has one. Set by the table reads. */
  upcoming?: UpcomingMasterRate;
  /** Whether a factory record references it, from the read's usage flag. */
  used?: boolean;
  /** Colour ids referenced by purchases, so an in-use colour keeps its name. */
  usedColourIds?: string[];
  values: Record<string, string>;
  /** The read's optimistic-lock version, so a save or delete names the row it read. */
  version?: number;
}
/** A rate that starts after today: its first day and its amount as exact decimal text. */
export interface UpcomingMasterRate {
  effectiveOn: string;
  rate: string;
}
export type MasterData = Record<MasterCategory, MasterRecord[]>;
export interface MasterField {
  description?: string;
  key: string;
  label: string;
  max?: number;
  min?: number;
  optional?: boolean;
  options?: readonly string[];
  /** The master's dated rate. Its amount changes only through a previewed rate change. */
  rate?: boolean;
  source?: MasterCategory;
  type?: "integer" | "number" | "year";
}
interface MasterConfig {
  description: string;
  fields: MasterField[];
  label: string;
  /** A master with exactly one row: the directory links to it and offers no add. */
  singleton?: boolean;
  singular: string;
}
const nameField: MasterField = { key: "name", label: "Name" };
export const masterConfig: Record<MasterCategory, MasterConfig> = {
  carriers: {
    description: "Transport providers available for receiving entries.",
    fields: [nameField],
    label: "Carriers",
    singular: "carrier",
  },
  contractors: {
    description:
      "One active contractor, production-date rates, monthly earnings, and cumulative payments.",
    fields: [nameField, { key: "startDate", label: "Start date" }],
    label: "Contractors",
    singular: "contractor",
  },
  customers: {
    description:
      "Individuals and agents, with optional agency details, contacts, and phone numbers.",
    fields: [
      nameField,
      { key: "customerType", label: "Customer type" },
      { key: "agencyName", label: "Agency name", optional: true },
    ],
    label: "Customers",
    singular: "customer",
  },
  dressing: {
    description: "Available dressing machines and their cost for each cut.",
    fields: [nameField, { key: "rate", label: "Cost / cut (₹)", rate: true, type: "number" }],
    label: "Dressing machines",
    singular: "dressing machine",
  },
  power: {
    description:
      "The factory's electricity cost per square foot, from a monthly bill, a production estimate and a variable rate.",
    fields: [
      { key: "fixedAmount", label: "Monthly fixed amount (₹)", type: "number" },
      { key: "productionEstimate", label: "Production estimate (sq. ft. / month)", type: "number" },
      { key: "variableRate", label: "Variable cost / sq. ft. (₹)", type: "number" },
    ],
    label: "Power cost",
    singleton: true,
    singular: "power cost",
  },
  processing: {
    description: "Factory lines available for grinding, curing, and polishing.",
    fields: [nameField],
    label: "Processing lines",
    singular: "processing line",
  },
  quarries: {
    description: "Block sources, block codes, opening numbering, and their own available colours.",
    fields: [
      nameField,
      {
        key: "abbreviation",
        label: "Block code",
      },
      {
        key: QUARRY_OPENING_BLOCK_NUMBER_KEY,
        label: "Starting block number",
        min: 1,
        optional: true,
        type: "integer",
      },
      { key: "colours", label: "Colours" },
    ],
    label: "Quarries",
    singular: "quarry",
  },
  sawing: {
    description: "Sawing cost uses output area at the configured rate per square foot.",
    fields: [nameField, { key: "area", label: "Cost / sq. ft. (₹)", rate: true, type: "number" }],
    label: "Sawing machines",
    singular: "sawing machine",
  },
  stock: {
    description: "Stage-specific consumables and work rates used to calculate processing costs.",
    fields: [
      { key: "type", label: "Consumable type", options: CONSUMABLE_TYPES },
      { key: "name", label: "Name / quality" },
      {
        description: "Processing is costed by area, not by physical stock quantity.",
        key: "unit",
        label: "Work unit",
        options: CONSUMABLE_WORK_UNITS,
      },
      { key: "rate", label: "Cost / sq. ft. (₹)", rate: true, type: "number" },
    ],
    label: "Consumables",
    singular: "consumable",
  },
  transport: {
    description: "One agreed delivery charge for each carrier and quarry combination.",
    fields: [
      { key: "carrierId", label: "Carrier", source: "carriers" },
      { key: "quarryId", label: "Quarry", source: "quarries" },
      { key: "rate", label: "Delivery charge (₹ / trip)", rate: true, type: "number" },
    ],
    label: "Transport rates",
    singular: "transport rate",
  },
};
export function createEmptyMasterData(): MasterData {
  return {
    carriers: [],
    contractors: [],
    customers: [],
    dressing: [],
    power: [],
    processing: [],
    quarries: [],
    sawing: [],
    stock: [],
    transport: [],
  };
}

/** The quarry's colours as id/name pairs, in the order the master record lists them. */
export function getQuarryColours(
  quarryId: string,
  data: MasterData
): { id: string; name: string }[] {
  const quarry = data.quarries.find((record) => record.id === quarryId);
  const names = quarry?.colours ?? [];
  const ids = quarry?.colourIds ?? [];
  return names.flatMap((name, index) => {
    const id = ids[index];
    return id ? [{ id, name }] : [];
  });
}
export function getQuarryColourIds(quarryId: string, data: MasterData): string[] {
  return getQuarryColours(quarryId, data).map((colour) => colour.id);
}
export function getQuarryColourLabel(quarryId: string, colourId: string, data: MasterData): string {
  return getQuarryColours(quarryId, data).find((colour) => colour.id === colourId)?.name ?? "";
}
export function findMaster(category: MasterCategory, id: string, data: MasterData) {
  return data[category].find((record) => record.id === id)?.values;
}
/** The display name of a master id, or an empty string when the id is not in the loaded list. */
export function getMasterLabel(category: MasterCategory, id: string, data: MasterData): string {
  return data[category].find((record) => record.id === id)?.values.name ?? "";
}
export function masterFieldText(field: MasterField, record: MasterRecord): string {
  if (field.key === "colours") {
    return record.colours?.join(", ") || "—";
  }
  const value = record.values[field.key] ?? "";
  if (field.key === "customerType") {
    return value === "agent" ? "Agent" : "Individual";
  }
  if (field.source) {
    return record.labels?.[field.key] || "—";
  }
  if (field.type === "integer" || field.type === "year") {
    return value || "—";
  }
  if (field.type === "number") {
    return formatMasterRateAmount(value);
  }
  return value || "—";
}

/** A rupee amount as the master lists show it, e.g. ₹1,200 or ₹12.50. */
export function formatMasterRateAmount(value: string | number): string {
  return formatAmount(value);
}
export function masterRecordLabel(category: MasterCategory, record: MasterRecord): string {
  return category === "transport"
    ? masterConfig.transport.fields
        .filter((field) => field.source)
        .map((field) => masterFieldText(field, record))
        .join(" · ")
    : record.values.name;
}
function validateMasterFields(
  fields: MasterField[],
  values: Record<string, string>
): string | null {
  for (const field of fields.filter((item) => item.key !== "colours")) {
    const value = values[field.key] ?? "";
    if (field.optional && !value) {
      continue;
    }
    const parsed = masterFieldSchema(field).safeParse(value);
    if (!parsed.success) {
      return parsed.error.issues[0].message;
    }
    if (field.options && !field.options.includes(value)) {
      return `Select a predefined ${field.label.toLowerCase()}.`;
    }
  }
  return null;
}
function validateQuarryPrefix(
  category: MasterCategory,
  values: Record<string, string>
): string | null {
  if (category !== "quarries") {
    return null;
  }
  const prefix = quarryPrefixSchema.safeParse(values.abbreviation);
  return prefix.success ? null : prefix.error.issues[0].message;
}

/**
 * Pure validation and normalization shared by the forms. Returns the record as it will be stored,
 * or the message to show. Checks that compare a record with the saved rows — duplicate names and
 * codes, a locked identity, an in-use colour — run on the server at save time, with the same text.
 * An edit (`editing`) leaves out the rate fields: a rate changes only through a previewed change.
 */
export function buildMasterRecord(
  category: MasterCategory,
  record: MasterRecord,
  editing = false
): { error: string } | { record: MasterRecord } {
  if (category === "contractors") {
    return { error: "Use the contractor form to maintain effective-dated rates and payments." };
  }
  const values = Object.fromEntries(
    Object.entries(record.values).map(([key, value]) => [key, value.trim()])
  );
  if (category === "quarries") {
    values.abbreviation = values.abbreviation?.toUpperCase() ?? "";
  }
  const contacts =
    category === "customers" ? normalizeCustomerContacts(record.contacts ?? []) : undefined;
  const colours =
    category === "quarries" ? (record.colours ?? []).map((colour) => colour.trim()) : undefined;
  const fields = masterConfig[category].fields.filter((field) => !(editing && field.rate));
  const error =
    validateMasterFields(fields, values) ??
    validateQuarryPrefix(category, values) ??
    (colours ? validateQuarryColours(colours) : null) ??
    (contacts ? validateCustomerDetails(values, contacts) : null);
  if (error) {
    return { error };
  }
  return {
    record: {
      id: record.id,
      values,
      ...(contacts ? { contacts } : {}),
      ...(colours ? { colours } : {}),
    },
  };
}
