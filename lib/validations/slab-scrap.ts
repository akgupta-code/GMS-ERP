import { z } from "zod";
import { SCRAP_REASON_MAX_LENGTH } from "@/constants/slab-scrap";

export const slabScrapInputSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(1, "Enter a reason for scrapping these slabs.")
      .max(SCRAP_REASON_MAX_LENGTH),
    selectedIds: z.array(z.string().min(1)).min(1, "Select at least one slab to scrap."),
  })
  .refine((value) => new Set(value.selectedIds).size === value.selectedIds.length, {
    message: "Each slab can only be selected once.",
    path: ["selectedIds"],
  });
