import {
  MAX_OPENING_BLOCK_YEAR,
  MIN_OPENING_BLOCK_YEAR,
  QUARRY_OPENING_BLOCK_NUMBER_KEY,
  QUARRY_OPENING_BLOCK_YEAR_KEY,
} from "@/constants/block-numbering";
import { CONSUMABLE_TYPES, CONSUMABLE_WORK_UNITS } from "@/constants/consumables";
import { factorySections } from "@/lib/factory/data";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import { validateBlockNumberingSettings } from "@/lib/masters/block-numbering";
import {
  type CustomerContact,
  normalizeCustomerContacts,
  validateCustomerDetails,
} from "@/lib/masters/customers";
import { validateQuarryColours } from "@/lib/masters/quarry-colours";
import { masterFieldSchema, quarryPrefixSchema } from "@/lib/validations/master-data";
import type { ContractorDetails } from "@/types/contractor";

export const masterCategories = [
  "quarries",
  "carriers",
  "transport",
  "dressing",
  "sawing",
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
  values: Record<string, string>;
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
  source?: MasterCategory;
  type?: "integer" | "number" | "year";
}
interface MasterConfig {
  description: string;
  fields: MasterField[];
  label: string;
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
    fields: [nameField, { key: "rate", label: "Cost / cut (₹)", type: "number" }],
    label: "Dressing machines",
    singular: "dressing machine",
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
        label: "Block sequence",
        min: 1,
        optional: true,
        type: "integer",
      },
      {
        key: QUARRY_OPENING_BLOCK_YEAR_KEY,
        label: "Opening marking year",
        max: MAX_OPENING_BLOCK_YEAR,
        min: MIN_OPENING_BLOCK_YEAR,
        optional: true,
        type: "year",
      },
      { key: "colours", label: "Colours" },
    ],
    label: "Quarries",
    singular: "quarry",
  },
  sawing: {
    description: "Sawing cost uses output area at the configured rate per square foot.",
    fields: [nameField, { key: "area", label: "Cost / sq. ft. (₹)", type: "number" }],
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
      { key: "rate", label: "Cost / sq. ft. (₹)", type: "number" },
    ],
    label: "Consumables",
    singular: "consumable",
  },
  transport: {
    description: "One agreed delivery charge for each carrier and quarry combination.",
    fields: [
      { key: "carrierId", label: "Carrier", source: "carriers" },
      { key: "quarryId", label: "Quarry", source: "quarries" },
      { key: "rate", label: "Delivery charge (₹ / trip)", type: "number" },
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
export function masterFieldText(
  field: MasterField,
  record: MasterRecord,
  data: MasterData
): string {
  if (field.key === "colours") {
    return record.colours?.join(", ") || "—";
  }
  const value = record.values[field.key] ?? "";
  if (field.key === "customerType") {
    return value === "agent" ? "Agent" : "Individual";
  }
  if (field.source) {
    return data[field.source].find((item) => item.id === value)?.values.name ?? "—";
  }
  if (field.type === "integer" || field.type === "year") {
    return value || "—";
  }
  if (field.type === "number") {
    return new Intl.NumberFormat("en-IN", {
      currency: "INR",
      maximumFractionDigits: 2,
      style: "currency",
    }).format(Number(value));
  }
  return value || "—";
}
export function masterRecordLabel(
  category: MasterCategory,
  record: MasterRecord,
  data: MasterData
): string {
  return category === "transport"
    ? masterConfig.transport.fields
        .filter((field) => field.source)
        .map((field) => masterFieldText(field, record, data))
        .join(" · ")
    : record.values.name;
}
function masterIsUsed(
  category: MasterCategory,
  record: MasterRecord,
  records: FactoryRecords,
  data: MasterData
): boolean {
  const { name } = record.values;
  // Purchased blocks carry the only full generated codes for a quarry, so their
  // presence must protect the name and prefix even if an older saved block lacks
  // an operation snapshot. Transport references alone must not affect numbering.
  if (
    category === "quarries" &&
    records.blocks.some(
      (block) => block.party === name || block.operation?.values.quarry === record.id
    )
  ) {
    return true;
  }
  if (
    category === "quarries" &&
    data.transport.some((item) => item.values.quarryId === record.id)
  ) {
    return true;
  }
  if (
    category === "carriers" &&
    data.transport.some((item) => item.values.carrierId === record.id)
  ) {
    return true;
  }
  if (category === "transport") {
    return records.receiving.some(
      (item) =>
        item.operation?.values.carrier === record.values.carrierId &&
        item.operation?.values.quarry === record.values.quarryId
    );
  }
  if (category === "contractors") {
    return (
      !record.contractor?.archivedOn ||
      Boolean(record.contractor?.finalizedMonths?.length) ||
      Boolean(record.contractor?.payments.length) ||
      records.lots.some((lot) =>
        (lot.operation?.contractorProduction ?? []).some(
          (admission) =>
            admission.stockedOn >= record.values.startDate &&
            (!record.contractor?.archivedOn || admission.stockedOn < record.contractor.archivedOn)
        )
      )
    );
  }
  if (
    category === "customers" &&
    records.bookings.some(
      (booking) =>
        booking.draft.customerId === record.id ||
        booking.pendingChange?.draft.customerId === record.id ||
        booking.history.some((entry) => entry.draft?.customerId === record.id)
    )
  )
    return true;
  return factorySections
    .map((section) => records[section])
    .some((rows) =>
      rows.some(({ operation }) => {
        if (!operation) {
          return false;
        }
        if (category === "quarries") {
          return operation.values.quarry === record.id;
        }
        if (category === "carriers") {
          return operation.values.carrier === record.id;
        }
        if (category === "customers") {
          return operation.customerId === record.id || Boolean(operation.customers?.includes(name));
        }
        if (category === "stock") {
          return operation.lines.some((line) => line.values.item === record.id);
        }
        if (category === "dressing") {
          return (
            operation.cuts?.some((cut) => cut.values.machine === record.id) ??
            operation.values.machine === record.id
          );
        }
        return operation.values.machine === record.id;
      })
    );
}
function validateMasterFields(
  category: MasterCategory,
  values: Record<string, string>,
  data: MasterData
): string | null {
  for (const field of masterConfig[category].fields.filter((item) => item.key !== "colours")) {
    const value = values[field.key] ?? "";
    if (field.optional && !value) {
      continue;
    }
    const parsed = masterFieldSchema(field).safeParse(value);
    if (!parsed.success) {
      return parsed.error.issues[0].message;
    }
    if (field.source && !data[field.source].some((item) => item.id === value)) {
      return `Select an existing ${field.label.toLowerCase()}.`;
    }
    if (field.options && !field.options.includes(value)) {
      return `Select a predefined ${field.label.toLowerCase()}.`;
    }
  }
  return null;
}
function validateMasterUniqueness(
  category: MasterCategory,
  values: Record<string, string>,
  others: MasterRecord[]
): string | null {
  if (category === "quarries") {
    const prefix = quarryPrefixSchema.safeParse(values.abbreviation);
    if (!prefix.success) {
      return prefix.error.issues[0].message;
    }
  }
  if (
    category === "transport" &&
    others.some(
      (item) =>
        item.values.carrierId === values.carrierId && item.values.quarryId === values.quarryId
    )
  ) {
    return "This carrier and quarry already have a rate. Edit the existing rate.";
  }
  if (
    category !== "transport" &&
    others.some((item) => item.values.name.toLowerCase() === values.name.toLowerCase())
  ) {
    return "A record with this name already exists.";
  }
  if (
    category === "quarries" &&
    others.some((item) => item.values.abbreviation === values.abbreviation)
  ) {
    return "This block code prefix is already assigned to another quarry.";
  }
  return null;
}
function validateMasterIdentity(
  category: MasterCategory,
  values: Record<string, string>,
  existing: MasterRecord | undefined,
  isUsed: (record: MasterRecord) => boolean
): string | null {
  if (existing && isUsed(existing)) {
    const identityKeys =
      category === "transport"
        ? ["carrierId", "quarryId"]
        : [
            "name",
            ...(category === "quarries" ? ["abbreviation"] : []),
            ...(category === "stock" ? ["type", "unit"] : []),
          ];
    if (identityKeys.some((key) => existing.values[key] !== values[key])) {
      return "This record is in use. Keep its name, identity, and units unchanged; rates can still be updated.";
    }
  }
  return null;
}

/**
 * Pure validation and normalization shared by the backend data
 * source. Returns the record exactly as it would be stored, or the message to show.
 */
export function buildMasterRecord(
  category: MasterCategory,
  record: MasterRecord,
  data: MasterData,
  records: FactoryRecords,
  isUsed: (record: MasterRecord) => boolean = (item) => masterIsUsed(category, item, records, data)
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
  const existing = data[category].find((item) => item.id === record.id);
  const others = data[category].filter((item) => item.id !== record.id);
  const contacts =
    category === "customers"
      ? normalizeCustomerContacts(record.contacts ?? existing?.contacts ?? [])
      : undefined;
  const colours =
    category === "quarries"
      ? (record.colours ?? existing?.colours ?? []).map((colour) => colour.trim())
      : undefined;
  const error =
    validateMasterFields(category, values, data) ??
    (category === "quarries"
      ? validateBlockNumberingSettings(existing?.values ?? {}, values, records)
      : null) ??
    (colours
      ? validateQuarryColours(colours, existing, existing?.id ?? record.id, records)
      : null) ??
    (contacts ? validateCustomerDetails(values, contacts) : null) ??
    validateMasterUniqueness(category, values, others) ??
    validateMasterIdentity(category, values, existing, isUsed);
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
