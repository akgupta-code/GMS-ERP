import { z } from "zod";

// Same decimal shape a number input can produce. Amounts travel as text so
// the stored decimal and the displayed currency value stay exact.
const decimalPattern = /^([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+-]?[0-9]{1,3})?$/;

/**
 * The bounded text field message (`lib/validations/master-data.ts`), with the
 * field label already in the displayed lowercase form.
 */
export function masterTextSchema(label: string) {
  const message = `Enter ${label} (up to 100 characters).`;
  return z.string().trim().min(1, message).max(100, message);
}

/**
 * The non-negative amount field messages. An empty input reports the length
 * message, exactly like the shared field validation.
 */
export function masterAmountSchema(label: string) {
  const lengthMessage = `Enter ${label} (up to 100 characters).`;
  const amountMessage = `Enter a non-negative amount for ${label}.`;
  return z
    .string()
    .trim()
    .min(1, lengthMessage)
    .max(100, lengthMessage)
    .regex(decimalPattern, amountMessage)
    .refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0, amountMessage);
}
