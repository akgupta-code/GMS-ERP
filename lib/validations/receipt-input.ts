import { z } from "zod";
import { FACTORY_VEHICLE_NO_MAX_LENGTH } from "@/constants/factory-form";
import { DIMENSION_PATTERN, MAX_DECIMAL_LENGTH } from "@/lib/validations/decimal";

const RECEIVED_AT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
// `ABBR-n`, or the legacy `ABBR-n-YY` that codes carry until the numbering change lands.
const BLOCK_CODE_PATTERN = /^[A-Za-z0-9]{2,8}-\d+(?:-\d{2})?$/;
const MAX_LINES = 1000;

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

const receivedAt = z.string().regex(RECEIVED_AT_PATTERN, "Enter a valid received date + time.");

// Optional and free text: trimmed and uppercased; an empty value is stored as no number.
const vehicleNo = z
  .string()
  .trim()
  .refine(
    (value) => Array.from(value).length <= FACTORY_VEHICLE_NO_MAX_LENGTH,
    `Keep the Vehicle No. within ${FACTORY_VEHICLE_NO_MAX_LENGTH} characters.`
  )
  .transform((value) => (value === "" ? null : value.toUpperCase()))
  .nullable()
  .optional();

const line = z.strictObject({
  blockCode: z.string().regex(BLOCK_CODE_PATTERN, "Select a valid block code."),
  height: dimension,
  length: dimension,
  width: dimension,
});

const common = {
  carrierId: uuid,
  lines: z.array(line).min(1).max(MAX_LINES),
  notes,
  quarryId: uuid,
  receivedAt,
  vehicleNo,
};

export const receiptCreateSchema = z.strictObject({
  ...common,
  requestId: uuid,
});

export type ReceiptCreateInput = z.infer<typeof receiptCreateSchema>;

export const receiptUpdateSchema = z.strictObject({
  ...common,
  expectedVersion: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});

export type ReceiptUpdateInput = z.infer<typeof receiptUpdateSchema>;
