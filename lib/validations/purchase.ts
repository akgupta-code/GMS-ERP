import { z } from "zod";

// These schemas validate the editable strings without changing the saved draft.
// Master-data membership and block numbering are checked by the command.
const required = (label: string) =>
  z.string().refine((value) => value.trim().length > 0, `Enter ${label}.`);

const purchaseFieldSchemas = {
  colour: required("colour"),
  marked: required("date of marking").refine(
    (value) => !value.trim() || Number.isFinite(Date.parse(value)),
    "Enter a valid date of marking."
  ),
  price: required("price per unit (₹)").refine(
    (value) => !value.trim() || (Number.isFinite(Number(value)) && Number(value) >= Number.EPSILON),
    "Enter a valid positive value for price per unit (₹)."
  ),
  quarry: required("quarry"),
  unit: required("pricing method"),
} as const;

// A billed quantity is normalized only for the purchase command's numeric check;
// the original string remains in the persisted draft.
export const purchaseBilledQuantitySchema = z
  .string()
  .refine(
    (value) => value.trim().length > 0 && Number.isFinite(Number(value)) && Number(value) > 0,
    "Enter a valid positive billed quantity (m³)."
  )
  .transform(Number);

export const purchaseReferenceSchema = z
  .object({ id: z.string().regex(/^PUR-\d+$/), purchaseId: z.string().optional() })
  .refine((value) => value.id === value.purchaseId, "Use the generated purchase reference.");

export const purchaseRowsSchema = z
  .array(z.object({ id: z.string(), values: z.record(z.string(), z.string()) }))
  .min(1, "Add at least one block to this purchase.")
  .refine(
    (lines) => new Set(lines.map((line) => line.id)).size === lines.length,
    "Each block row must have its own identity."
  );

export const purchaseNotesSchema = z
  .string()
  .max(1000, "Keep purchase notes within 1,000 characters.");

export function purchaseFieldSchema(key: string) {
  return Object.hasOwn(purchaseFieldSchemas, key)
    ? purchaseFieldSchemas[key as keyof typeof purchaseFieldSchemas]
    : undefined;
}
