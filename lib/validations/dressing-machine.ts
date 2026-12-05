import { z } from "zod";
import { masterAmountSchema, masterTextSchema } from "@/lib/validations/master-amount";

export const dressingMachineSchema = z.strictObject({
  expectedVersion: z.number().int().positive().nullable(),
  name: masterTextSchema("name"),
  rate: masterAmountSchema("cost / cut (₹)"),
});

/** An edit may leave the rate out: rates change only through a previewed and applied change. */
export const dressingMachineEditSchema = dressingMachineSchema.partial({ rate: true });

export type DressingMachineInput = z.infer<typeof dressingMachineSchema>;
export type DressingMachineEditInput = z.infer<typeof dressingMachineEditSchema>;
