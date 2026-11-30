import { z } from "zod";

// The shared scrap form owns the picker and the reason control, and the first
// message for every value, so the server accepts the same values it can produce (an empty
// reason, an empty selection) and lets the database report its message in its
// own order. Only the payload shape, the request identity, and the payload bounds are
// enforced here; the database derives the entry, its items and every frozen field.
const MAX_CODE_LENGTH = 200;
const MAX_REASON_LENGTH = 2000;
const MAX_SLABS = 500;

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

// The textarea caps the reason; a direct call gets the same bound. Whether a
// reason is required is the database's validation message.
const reason = z
  .string()
  .refine(
    (value) => Array.from(value).length <= MAX_REASON_LENGTH,
    "Keep the scrap reason within 2,000 characters."
  );

export const scrapRecordSchema = z.strictObject({
  reason,
  requestId: uuid,
  slabCodes: z.array(z.string().max(MAX_CODE_LENGTH)).max(MAX_SLABS, "Too many slabs."),
});

export type ScrapRecordInput = z.infer<typeof scrapRecordSchema>;
