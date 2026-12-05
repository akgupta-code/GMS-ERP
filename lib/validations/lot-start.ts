import { z } from "zod";

/**
 * The organise hand-off's cap: at most 200 slab codes in `?slabs=`, each at most 64 characters, no
 * repeats. 200 is the sawing job cap, and it keeps the URL well under common length limits. A value
 * over the cap is dropped, so the form opens with no slabs selected rather than a partial set.
 */
export const LOT_START_SLAB_LIMIT = 200;
export const LOT_START_SLAB_CODE_LENGTH = 64;

const slabsParamSchema = z
  .string()
  .transform((text) => text.split(","))
  .pipe(
    z
      .array(z.string().min(1).max(LOT_START_SLAB_CODE_LENGTH))
      .min(1)
      .max(LOT_START_SLAB_LIMIT)
      .refine((ids) => new Set(ids).size === ids.length)
  )
  .optional()
  .catch(undefined);

/** A lot route's query: the organise hand-off's slabs and the quoted-price focus. */
export const lotStartSchema = z.object({
  focus: z.literal("quoted-price").optional().catch(undefined),
  slabs: slabsParamSchema,
});

export interface LotStartRoute {
  focusQuotedPrice: boolean;
  startingSlabIds?: string[];
}

/** The lot route's start from its query; an invalid value is dropped, never rejected. */
export function parseLotStart(query: string): LotStartRoute {
  const parsed = lotStartSchema.safeParse(Object.fromEntries(new URLSearchParams(query)));
  const data = parsed.success ? parsed.data : {};
  return {
    focusQuotedPrice: data.focus === "quoted-price",
    ...(data.slabs === undefined ? {} : { startingSlabIds: data.slabs }),
  };
}
