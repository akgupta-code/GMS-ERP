import { z } from "zod";

// The shared processing form owns the field controls and the first message
// for every value, so the server accepts the same values it can produce (an empty stage, an
// invalid datetime, a slab outside the stage) and lets the database report its
// message in its own order. Only the payload shape, the identity fields, and the load bounds
// are enforced here; an area, rate or cost key is rejected by `strictObject` because the
// server derives it.
const MAX_CODE_LENGTH = 200;
const MAX_LINES = 200;
const MAX_NOTES_LENGTH = 1000;
const MAX_SCRAP_REASON_LENGTH = 2000;
const MAX_SLABS = 500;

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

// The textarea caps notes; a direct call gets the same shape bound.
const notes = z
  .string()
  .refine(
    (value) => Array.from(value).length <= MAX_NOTES_LENGTH && !value.includes("\0"),
    "Keep notes within 1,000 characters."
  );

// The textarea caps the scrap reason the same way; whether one is required when slabs are
// scrapped is a database validation message.
const scrapReason = z
  .string()
  .refine(
    (value) => Array.from(value).length <= MAX_SCRAP_REASON_LENGTH,
    "Keep the scrap reason within 2,000 characters."
  );

const line = z.strictObject({
  consumableId: z.string().max(MAX_CODE_LENGTH),
  lineKey: z.string().max(MAX_CODE_LENGTH),
});

const payload = {
  lines: z.array(line).max(MAX_LINES, "Too many consumable lines."),
  notes,
  processingLineId: z.string().max(MAX_CODE_LENGTH),
  scrappedCodes: z.array(z.string().max(MAX_CODE_LENGTH)),
  scrapReason,
  slabCodes: z.array(z.string().max(MAX_CODE_LENGTH)).max(MAX_SLABS, "Too many slabs."),
  stage: z.string().max(100),
  startedAt: z.string().max(40),
};

export const processingCreateSchema = z.strictObject({
  ...payload,
  requestId: uuid,
});

export type ProcessingCreateInput = z.infer<typeof processingCreateSchema>;

export const processingUpdateSchema = z.strictObject({
  ...payload,
  expectedVersion: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

export type ProcessingUpdateInput = z.infer<typeof processingUpdateSchema>;
