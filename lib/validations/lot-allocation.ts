import { z } from "zod";

export const lotAllocationInputSchema = z.object({
  destinationLotId: z.string().trim().min(1, "Choose a destination lot."),
  selectedIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one slab to add.")
    .refine((ids) => new Set(ids).size === ids.length, "Select each slab only once."),
});

export type LotAllocationInput = z.infer<typeof lotAllocationInputSchema>;
