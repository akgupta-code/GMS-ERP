import { z } from "zod";
import { DIMENSION_PATTERN, MAX_DECIMAL_LENGTH } from "@/lib/validations/decimal";

const DRESSED_AT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const MAX_CUTS = 200;
const MAX_LINES = 200;

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

const dimension = z
  .string()
  .max(MAX_DECIMAL_LENGTH)
  .regex(DIMENSION_PATTERN, "Enter a valid decimal.");

// The textarea caps notes; a direct call gets the same message.
const notes = z
  .string()
  .refine(
    (value) => Array.from(value).length <= 1000 && !value.includes("\0"),
    "Keep notes within 1,000 characters."
  );

const dressedAt = z.string().regex(DRESSED_AT_PATTERN, "Enter a valid dressing date + time.");

const cut = z.strictObject({
  cutKey: z.string().min(1).max(100),
  machineId: uuid,
});

const line = z.strictObject({
  // An absent or null code asks the server to allocate the next block-wide number.
  code: z.string().max(200).nullish(),
  height: dimension,
  length: dimension,
  width: dimension,
});

// Empty cut and line arrays are accepted so the database can report its first
// message in its own order (`Add at least one cut with a unique row.` before
// `Add at least one dressed piece.`).
const common = {
  blockCode: z.string().min(1).max(100).nullish(),
  cuts: z.array(cut).max(MAX_CUTS, "Too many cuts."),
  dressedAt,
  dressingId: uuid.nullish(),
  lines: z.array(line).max(MAX_LINES, "Too many dressed pieces."),
  notes,
  pieceCode: z.string().min(1).max(200).nullish(),
};

export const dressingCreateSchema = z.strictObject({
  ...common,
  requestId: uuid,
});

export type DressingCreateInput = z.infer<typeof dressingCreateSchema>;

export const dressingUpdateSchema = z.strictObject({
  ...common,
  expectedVersion: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

export type DressingUpdateInput = z.infer<typeof dressingUpdateSchema>;
