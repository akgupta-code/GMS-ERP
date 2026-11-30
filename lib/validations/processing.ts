import { z } from "zod";

export const processingSelectionSchema = z.object({
  selectedIds: z
    .array(z.string())
    .min(1, "Select at least one block or slab.")
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "Each block or slab can only be selected once."
    ),
});

export const processingScrapSelectionSchema = z
  .object({
    scrappedIds: z.array(z.string()).optional(),
    scrapReason: z.string().optional(),
    selectedIds: z.array(z.string()),
  })
  .refine(
    ({ scrappedIds = [], selectedIds }) =>
      new Set(scrappedIds).size === scrappedIds.length &&
      scrappedIds.every((id) => selectedIds.includes(id)),
    "Choose distinct scrapped slabs from this processing entry's selected slabs."
  )
  .refine(
    ({ scrappedIds = [], scrapReason }) => scrappedIds.length === 0 || Boolean(scrapReason?.trim()),
    "Enter a reason for the scrapped slabs."
  );

// Match numberValue's finite-number fallback while retaining the editable string.
export const processingConsumableRowSchema = z.object({
  values: z.object({
    item: z.string().optional(),
    processedArea: z
      .string()
      .optional()
      .refine((value) => {
        const area = Number(value);
        return Number.isFinite(area) && area > 0;
      }, "The selected slabs have no measurable area to process."),
  }),
});
