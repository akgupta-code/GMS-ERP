import { z } from "zod";
import { CONSUMABLE_TYPES, CONSUMABLE_WORK_UNITS } from "@/constants/consumables";
import { masterAmountSchema, masterTextSchema } from "@/lib/validations/master-amount";

export const consumableSchema = z.strictObject({
  expectedVersion: z.number().int().positive().nullable(),
  name: masterTextSchema("name"),
  rate: masterAmountSchema("cost / sq. ft. (₹)"),
  // Fields validate in type, name, unit, rate order, which sets the first message shown.
  type: masterTextSchema("consumable type").refine(
    (value) => (CONSUMABLE_TYPES as readonly string[]).includes(value),
    "Select a predefined consumable type."
  ),
  unit: masterTextSchema("work unit").refine(
    (value) => (CONSUMABLE_WORK_UNITS as readonly string[]).includes(value),
    "Select a predefined work unit."
  ),
});

export type ConsumableInput = z.infer<typeof consumableSchema>;
