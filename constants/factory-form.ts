import type { OperationField } from "@/lib/factory/factory-operations";

export const COLOR_OPERATION_FIELD: OperationField = {
  key: "colour",
  label: "Colour",
};

export const FACTORY_NOTES_MAX_LENGTH = 1000;
export const FACTORY_NOTES_ROWS = 3;
export const FACTORY_VEHICLE_NO_MAX_LENGTH = 20;

export const DRESSING_PIECE_FIELDS: OperationField[] = [
  { key: "length", label: "Length (cm)", type: "number" },
  { key: "width", label: "Width (cm)", type: "number" },
  { key: "height", label: "Height (cm)", type: "number" },
];

export const PURCHASE_BLOCK_FIELDS: OperationField[] = [
  { key: "billedQuantity", label: "Billed quantity (m³)", type: "number" },
  { key: "price", label: "Price / m³ (₹)", type: "number" },
];
