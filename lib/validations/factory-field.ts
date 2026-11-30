import { z } from "zod";
import type { OperationField } from "@/lib/factory/factory-operations";

// Validate the editable string without normalizing its persisted value.
export function factoryFieldSchema(field: OperationField) {
  const label = field.label.toLowerCase();
  return z
    .string()
    .refine((value) => field.optional || Boolean(value.trim()), `Enter ${label}.`)
    .refine(
      (value) =>
        !value.trim() ||
        field.type !== "number" ||
        (Number.isFinite(Number(value)) &&
          Number(value) >= (field.key === "kerf" ? 0 : Number.EPSILON)),
      `Enter a valid positive value for ${label}.`
    )
    .refine(
      (value) =>
        !(value.trim() && field.type?.startsWith("date")) || Number.isFinite(Date.parse(value)),
      `Enter a valid ${label}.`
    );
}
