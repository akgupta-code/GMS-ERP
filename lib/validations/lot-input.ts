import { z } from "zod";
import { LOT_IMAGE_PATH_PATTERN } from "@/constants/lot-images";

// The shared inventory form owns the field controls and the first message for
// every value, so the server accepts the values it can produce (a blank name, an invalid
// datetime, a quote the role cannot write) and lets the database report its message
// in its own order. Only the payload shape and the identity fields are enforced here; an area,
// a cost, an admission or a derived status is rejected by `strictObject` because the server
// derives it.
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

// `id` is accepted and dropped by the write, which replaces the whole set by position. A stored
// image names its Storage object; a legacy image still carries its data URL until it is backfilled.
const image = z
  .strictObject({
    id: z.string().optional(),
    name: z.string(),
    note: z.string(),
    src: z.string().optional(),
    storagePath: z.string().regex(LOT_IMAGE_PATH_PATTERN).optional(),
  })
  .refine((item) => (item.src === undefined) !== (item.storagePath === undefined), {
    message: "Each image must be stored or carry its data.",
  });

const payload = {
  images: z.array(image).default([]),
  name: z.string(),
  notes: z.string(),
  // The form submits the stored value back as text; the database ignores it for an employee.
  quotedPrice: z.union([z.string(), z.number()]).nullish(),
  slabCodes: z.array(z.string()).default([]),
  stockedAt: z.string(),
};

export const lotCreateSchema = z.strictObject({
  ...payload,
  requestId: uuid,
});

export type LotCreateInput = z.infer<typeof lotCreateSchema>;

export const lotUpdateSchema = z.strictObject({
  ...payload,
  expectedVersion: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

export type LotUpdateInput = z.infer<typeof lotUpdateSchema>;

export const lotSlabsAddSchema = z.strictObject({
  requestId: uuid,
  slabCodes: z.array(z.string()),
});

export type LotSlabsAddInput = z.infer<typeof lotSlabsAddSchema>;

// `lotId` in the route path is the source lot, so only the destination travels in the body.
export const lotSlabsTransferSchema = z.strictObject({
  destinationLotId: uuid,
  requestId: uuid,
  slabCodes: z.array(z.string()),
});

export type LotSlabsTransferInput = z.infer<typeof lotSlabsTransferSchema>;
