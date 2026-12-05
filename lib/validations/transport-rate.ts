import { z } from "zod";

// Same decimal shape a number input can produce. The rate travels as text
// so the stored decimal and the displayed currency value stay exact.
const decimalPattern = /^([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+-]?[0-9]{1,3})?$/;
const rateMessage = "Enter a non-negative amount for delivery charge (₹ / trip).";
const lengthMessage = "Enter delivery charge (₹ / trip) (up to 100 characters).";

export const transportRateSchema = z.strictObject({
  carrierId: z.uuid("Select an existing carrier."),
  expectedVersion: z.number().int().positive().nullable(),
  quarryId: z.uuid("Select an existing quarry."),
  rate: z
    .string()
    .trim()
    .min(1, lengthMessage)
    .max(100, lengthMessage)
    .regex(decimalPattern, rateMessage)
    .refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0, rateMessage),
});

/** An edit may leave the rate out: rates change only through a previewed and applied change. */
export const transportRateEditSchema = transportRateSchema.partial({ rate: true });

export type TransportRateInput = z.infer<typeof transportRateSchema>;
export type TransportRateEditInput = z.infer<typeof transportRateEditSchema>;
