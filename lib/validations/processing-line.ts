import { z } from "zod";
import { masterTextSchema } from "@/lib/validations/master-amount";

export const processingLineSchema = z.strictObject({
  expectedVersion: z.number().int().positive().nullable(),
  name: masterTextSchema("name"),
});

export type ProcessingLineInput = z.infer<typeof processingLineSchema>;
