import { z } from "zod";

const stringValuesSchema = z.record(z.string(), z.string());
const lineSchema = z.object({
  id: z.string(),
  labels: stringValuesSchema.optional(),
  values: stringValuesSchema,
});
export const factoryDraftSchema = z.object({
  codeFormat: z.literal("plain").optional(),
  contractorProduction: z
    .array(z.object({ areaSqft: z.string(), slabId: z.string(), stockedOn: z.string() }))
    .optional(),
  customerId: z.string().optional(),
  customers: z.array(z.string()).optional(),
  cuts: z.array(lineSchema).optional(),
  id: z.string(),
  inputDressingId: z.string().optional(),
  labels: stringValuesSchema.optional(),
  lines: z.array(lineSchema),
  lotIds: z.array(z.string()).optional(),
  lotImages: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        note: z.string(),
        src: z.string(),
        storagePath: z.string().optional(),
      })
    )
    .optional(),
  lotPrices: stringValuesSchema.optional(),
  measurements: z
    .object({
      length: z.string().optional(),
      thickness: z.string().optional(),
      width: z.string().optional(),
    })
    .optional(),
  pieceSequence: z.number().int().nonnegative().optional(),
  purchaseId: z.string().optional(),
  salePricing: z.literal("billed-area").optional(),
  sawingRanges: z
    .array(z.object({ from: z.string(), length: z.string(), to: z.string(), width: z.string() }))
    .optional(),
  scrapAfterProcessing: z.boolean().optional(),
  scrappedIds: z.array(z.string()).optional(),
  scrapReason: z.string().optional(),
  selectedIds: z.array(z.string()),
  values: stringValuesSchema,
});
