import { z } from "zod";

export const bookingReferenceSchema = z.string().regex(/^BKG-\d+$/);
export const bookingDateSchema = z.iso.date();

const positiveNumber = z
  .string()
  .refine((value) => {
    const number = Number(value);
    return Number.isFinite(number) && number > 0;
  })
  .transform(Number);

// Empty values are allowed only when restoring incomplete bookings or pending prices.
const optionalPositiveNumber = z.string().transform((value, context) => {
  if (!value.trim()) return null;
  const result = positiveNumber.safeParse(value);
  if (!result.success) {
    context.addIssue({ code: "custom", message: "Expected a positive number." });
    return z.NEVER;
  }
  return result.data;
});

export const bookingActualDimensionSchema = positiveNumber;
const bookingRequiredBilledDimensionSchema = positiveNumber;
const bookingOptionalBilledDimensionSchema = optionalPositiveNumber;
export const bookingRequiredPriceSchema = positiveNumber;
export const bookingOptionalPriceSchema = optionalPositiveNumber;

export const bookingBilledMeasurementsSchema = z.object({
  billedHeight: bookingRequiredBilledDimensionSchema,
  billedLength: bookingRequiredBilledDimensionSchema,
});
export const bookingRestoredBilledMeasurementsSchema = z.object({
  billedHeight: bookingOptionalBilledDimensionSchema,
  billedLength: bookingOptionalBilledDimensionSchema,
});

const distinctSelectionSchema = z
  .array(z.string())
  .min(1)
  .refine((ids) => new Set(ids).size === ids.length);
export const bookingLotSelectionSchema = distinctSelectionSchema;
export const bookingSlabSelectionSchema = distinctSelectionSchema;
export const bookingMeasurementRowsSchema = z
  .array(z.object({ id: z.string() }))
  .refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length);
