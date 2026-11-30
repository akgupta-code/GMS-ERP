import { z } from "zod";

const colourSchema = z.strictObject({
  id: z.uuid().nullable(),
  name: z.string().trim().min(1).max(100),
});

export const quarrySchema = z
  .strictObject({
    abbreviation: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,8}$/),
    colours: z.array(colourSchema).min(1).max(100),
    expectedVersion: z.number().int().positive().nullable(),
    name: z.string().trim().min(1).max(100),
    openingBlockNumber: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
    openingBlockYear: z.number().int().min(2000).max(2099).nullable(),
  })
  .superRefine((quarry, context) => {
    if ((quarry.openingBlockNumber === null) !== (quarry.openingBlockYear === null)) {
      context.addIssue({
        code: "custom",
        message:
          "Set both the starting block number and opening marking year, or leave both empty.",
        path: ["openingBlockNumber"],
      });
    }

    const colourIds = quarry.colours.flatMap((colour) => (colour.id ? [colour.id] : []));
    if (new Set(colourIds).size !== colourIds.length) {
      context.addIssue({
        code: "custom",
        message: "A colour can appear only once.",
        path: ["colours"],
      });
    }

    const names = quarry.colours.map((colour) => colour.name.toLocaleLowerCase("en-US"));
    if (new Set(names).size !== names.length) {
      context.addIssue({
        code: "custom",
        message: "Colour names must be unique within this quarry.",
        path: ["colours"],
      });
    }
  });

export type QuarryInput = z.infer<typeof quarrySchema>;
