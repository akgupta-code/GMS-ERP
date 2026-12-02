import type { FactorySectionId } from "@/lib/factory/data";
import { formatFactoryCodeList } from "@/lib/factory/factory-codes";
import {
  type FactoryDraft,
  type FactoryRecords,
  getFactoryFields,
  getFactoryStage,
  operationSummary,
  type SaleCustomerName,
} from "@/lib/factory/factory-operations";
import type { MasterData } from "@/lib/masters/master-data";
import { prepareSaleMeasurements } from "@/lib/sales/sale-measurements";

export type AccessRole = "admin" | "employee";

// Mockup presentation rules, not authentication or backend authorization.
// Employee workflow creation stays enabled while the workbench's permissions are finalized.
// Explicit allowlists keep new financial fields out of employee views by default.
const employeeFieldKeys: Record<FactorySectionId, readonly string[]> = {
  blocks: ["quarry", "marked", "unit", "colour", "billedQuantity"],
  lots: ["lotName", "stocked"],
  pieces: ["block", "dressed", "machine", "cuts"],
  processing: ["stage", "started", "machine"],
  receiving: ["quarry", "carrier", "received", "vehicleNo"],
  sales: ["lot", "sold"],
  sawing: ["piece", "machine", "in", "out", "thickness", "kerf", "length", "width", "count"],
  slabs: ["length", "width", "thickness"],
};

// Summaries and table columns currently share their display labels as identifiers.
const employeeSummaryLabels: Record<FactorySectionId, readonly string[]> = {
  blocks: [
    "Purchase batch",
    "Billed quantity",
    "Actual dimensions",
    "Actual received volume",
    "Quantity variance",
    "Unit",
  ],
  lots: [
    "Lot Name",
    "Source quarry",
    "Total slabs",
    "Available slabs",
    "Reserved slabs",
    "Cumulative sq. ft.",
    "Quoted price / sq. ft.",
    "Slab UINs",
  ],
  pieces: [
    "Parent block",
    "Original dimensions",
    "Input piece",
    "Input dressing",
    "Input dimensions",
    "Input volume",
    "Machine",
    "Cuts",
    "Output pieces",
    "Original volume",
    "Dressed volume",
    "Dressing wastage",
  ],
  processing: ["Slab UINs", "Process stage", "Consumables", "Good slabs", "Scrapped slabs"],
  receiving: [
    "Block codes",
    "Source quarry",
    "Received date + time",
    "Vehicle No.",
    "Actual received volume",
  ],
  sales: [
    "Sale booking",
    "Lots",
    "Allowance",
    "Chargeable sq. ft.",
    "Customer",
    "Customers (legacy)",
    "Pieces selected",
    "Actual sq. ft.",
    "Billed sq. ft.",
    "Difference",
  ],
  sawing: [
    "Dressed piece",
    "Block dimensions",
    "Source slab dimensions",
    "Machine",
    "Thickness",
    "Slab dimensions",
    "Output / ideal",
    "Duration",
    "Output area",
    "Input volume",
    "Output volume",
    "Dimensional wastage",
    "Other sawing loss",
    "Sawing wastage",
  ],
  slabs: [
    "Slab dimensions",
    "Source slab dimensions",
    "Source quarry",
    "Source piece",
    "Area",
    "Slab volume",
    "Dimensional wastage",
  ],
};

const codeSummaryLabels = new Set([
  "Purchase batch",
  "Block codes",
  "Parent block",
  "Input piece",
  "Input dressing",
  "Dressed piece",
  "Slab UINs",
  "Source piece",
]);

export function canEditSection(role: AccessRole, section: FactorySectionId): boolean {
  return role === "admin" || section !== "blocks";
}

/** Presentation only: a row's own `canDelete` flag, which the server computes, is what enables it. */
export function canDeleteRecord(role: AccessRole): boolean {
  return role === "admin";
}

export function canCreateRecord(role: AccessRole, section: FactorySectionId): boolean {
  return section !== "slabs" && section !== "sales" && canEditSection(role, section);
}

export function getSectionActionLabel(role: AccessRole, section: FactorySectionId): string {
  if (section === "sales" && role === "employee") {
    return "Record sale measurements";
  }
  return getFactoryStage(section)?.action ?? "New record";
}

export function getSectionFields(role: AccessRole, section: FactorySectionId, master: MasterData) {
  return getFactoryFields(section, master).filter(
    (field) => role === "admin" || employeeFieldKeys[section].includes(field.key)
  );
}

export function getSectionColumns(role: AccessRole, section: FactorySectionId): string[] {
  const columns = getFactoryStage(section)?.columns ?? [
    "Slab dimensions",
    "Source quarry",
    "Source piece",
    "Area",
    "Accumulated cost",
  ];
  return columns.filter(
    (label) => role === "admin" || employeeSummaryLabels[section].includes(label)
  );
}

export function getSectionSummary(
  role: AccessRole,
  section: FactorySectionId,
  draft: FactoryDraft,
  records: FactoryRecords,
  data: MasterData,
  customers?: readonly SaleCustomerName[]
): [string, string][] {
  return operationSummary(section, draft, records, data, customers)
    .filter(([label]) => role === "admin" || employeeSummaryLabels[section].includes(label))
    .map(([label, value]) => [
      label,
      codeSummaryLabels.has(label) ? formatFactoryCodeList(value) : value,
    ]);
}

export function prepareSectionDraft(
  role: AccessRole,
  section: FactorySectionId,
  draft: FactoryDraft,
  savedDraft?: FactoryDraft
): FactoryDraft {
  const prepared = section === "sales" ? prepareSaleMeasurements(draft) : draft;
  if (role === "employee" && section === "lots") {
    // Only admins set quotes. Employee edits must preserve the saved rate, even
    // after switching roles with an unsaved admin quote still in the form.
    return {
      ...prepared,
      contractorProduction: savedDraft?.contractorProduction,
      values: { ...prepared.values, quotedPrice: savedDraft?.values.quotedPrice ?? "" },
    };
  }
  if (role === "admin" || section !== "sales") {
    return prepared;
  }
  // Employee measurements must neither set a selling rate nor clear an existing one,
  // including when switching perspectives with an unsaved admin price in the form.
  return { ...prepared, values: { ...prepared.values, price: savedDraft?.values.price ?? "" } };
}
