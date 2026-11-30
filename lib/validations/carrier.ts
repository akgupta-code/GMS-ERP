import { z } from "zod";

const nameMessage = "Enter name (up to 100 characters).";

export const carrierSchema = z.strictObject({
  expectedVersion: z.number().int().positive().nullable(),
  name: z.string().trim().min(1, nameMessage).max(100, nameMessage),
});

export type CarrierInput = z.infer<typeof carrierSchema>;
