import { z } from "zod";

export const lotTransferInputSchema = z
  .object({
    destinationLotId: z.string().trim().min(1, "Choose a destination lot."),
    selectedIds: z
      .array(z.string().min(1))
      .min(1, "Select at least one slab to move.")
      .refine((ids) => new Set(ids).size === ids.length, "Select each slab only once."),
    sourceLotId: z.string().trim().min(1, "Choose a source lot."),
  })
  .refine((input) => input.sourceLotId !== input.destinationLotId, {
    message: "Choose a different destination lot.",
    path: ["destinationLotId"],
  });

export type LotTransferInput = z.infer<typeof lotTransferInputSchema>;
