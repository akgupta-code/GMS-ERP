import { z } from "zod";
import type { MasterField } from "@/lib/masters/master-data";

const prefixPattern = /^[A-Z0-9]{2,8}$/;

export function masterFieldSchema(field: MasterField) {
  const label = field.label.toLowerCase();
  return z
    .string()
    .refine(
      (value) => (field.optional && !value) || (Boolean(value) && value.length <= 100),
      `Enter ${label} (up to 100 characters).`
    )
    .refine(
      (value) =>
        !value || field.type !== "number" || (Number.isFinite(Number(value)) && Number(value) >= 0),
      `Enter a non-negative amount for ${label}.`
    );
}

export const quarryPrefixSchema = z
  .string()
  .regex(prefixPattern, "Use 2–8 uppercase letters or numbers for the block code prefix.");

export const quarryColoursSchema = z
  .array(z.string())
  .refine(
    (colours) =>
      colours.length > 0 && colours.every((colour) => Boolean(colour) && colour.length <= 100),
    "Enter at least one colour, up to 100 characters per name."
  )
  .refine(
    (colours) => new Set(colours.map((colour) => colour.toLowerCase())).size === colours.length,
    "Each colour must be unique within this quarry."
  );
