import { z } from "zod";
import { masterAmountSchema, masterTextSchema } from "@/lib/validations/master-amount";

export const sawingMachineSchema = z.strictObject({
  area: masterAmountSchema("cost / sq. ft. (₹)"),
  expectedVersion: z.number().int().positive().nullable(),
  name: masterTextSchema("name"),
});

/** An edit may leave the rate out: rates change only through a previewed and applied change. */
export const sawingMachineEditSchema = sawingMachineSchema.partial({ area: true });

export type SawingMachineInput = z.infer<typeof sawingMachineSchema>;
export type SawingMachineEditInput = z.infer<typeof sawingMachineEditSchema>;
