import { z } from "zod";
import { masterAmountSchema, masterTextSchema } from "@/lib/validations/master-amount";

export const dressingMachineSchema = z.strictObject({
  expectedVersion: z.number().int().positive().nullable(),
  name: masterTextSchema("name"),
  rate: masterAmountSchema("cost / cut (₹)"),
});

export type DressingMachineInput = z.infer<typeof dressingMachineSchema>;
