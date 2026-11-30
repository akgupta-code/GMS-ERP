import { z } from "zod";
import { MAX_DECIMAL_LENGTH } from "@/lib/validations/decimal";

// The shared sawing form owns the field controls and the first message for
// every value, so the server accepts the same values it can produce (empty, invalid, or a
// number outside the form's native bounds) and lets the database report its
// message in its own order. Only the payload shape, the identity fields, and the load bounds
// are enforced here.
const MAX_RANGES = 200;
const MAX_SERIAL_LENGTH = 20;

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

const decimal = z.string().max(MAX_DECIMAL_LENGTH);
const serial = z.string().max(MAX_SERIAL_LENGTH);

// The textarea caps notes; a direct call gets the same message.
const notes = z
  .string()
  .refine(
    (value) => Array.from(value).length <= 1000 && !value.includes("\0"),
    "Keep notes within 1,000 characters."
  );

const range = z.strictObject({
  from: serial,
  length: decimal,
  to: serial,
  width: decimal,
});

const payload = {
  // Absent when the job carries ranges; the database reads the last range's `to` instead.
  count: z.string().nullish(),
  // An absent direction defaults to `width`; an invalid one gets the database's message.
  cutAxis: z.string().nullish(),
  kerf: decimal,
  length: decimal.nullish(),
  machineId: z.string().max(200),
  notes,
  pieceCode: z.string().max(200),
  ranges: z.array(range).max(MAX_RANGES, "Too many slab ranges.").nullish(),
  sawedIn: z.string(),
  sawedOut: z.string(),
  thickness: decimal,
  width: decimal.nullish(),
};

export const sawingCreateSchema = z.strictObject({
  ...payload,
  requestId: uuid,
});

export type SawingCreateInput = z.infer<typeof sawingCreateSchema>;

export const sawingUpdateSchema = z.strictObject({
  ...payload,
  expectedVersion: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

export type SawingUpdateInput = z.infer<typeof sawingUpdateSchema>;

// A slab's second face dimension is stored in the same `width` key as the job.
export const slabUpdateSchema = z.strictObject({
  expectedVersion: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  length: decimal,
  notes,
  thickness: decimal,
  width: decimal,
});

export type SlabUpdateInput = z.infer<typeof slabUpdateSchema>;
