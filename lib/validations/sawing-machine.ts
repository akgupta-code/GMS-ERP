import { z } from "zod";
import { masterAmountSchema, masterTextSchema } from "@/lib/validations/master-amount";

export const sawingMachineSchema = z.strictObject({
  area: masterAmountSchema("cost / sq. ft. (₹)"),
  expectedVersion: z.number().int().positive().nullable(),
  name: masterTextSchema("name"),
});

export type SawingMachineInput = z.infer<typeof sawingMachineSchema>;
