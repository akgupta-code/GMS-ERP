import { z } from "zod";

const DECIMAL_PATTERN = /^([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+-]?[0-9]{1,3})?$/;
const DATE_VALUE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MINIMUM_PRICE = "2.220446049250313080847263336181640625e-16";
const MINIMUM_QUANTITY = "5e-324";
const MAXIMUM_VALUE = "1.7976931348623157e308";
const LEADING_ZEROES = /^0+/;
const TRAILING_ZEROES = /0+$/;

// Compare decimal strings exactly without converting monetary values to binary floats.
function normalizedDecimal(value: string) {
  const [mantissa, exponent = "0"] = value.toLowerCase().split("e");
  const [integer, fraction = ""] = mantissa.split(".");
  const raw = `${integer}${fraction}`;
  const leadingZeros = raw.match(LEADING_ZEROES)?.[0].length ?? 0;
  const digits = raw.slice(leadingZeros).replace(TRAILING_ZEROES, "");
  if (!digits) return { digits: "", magnitude: 0 };
  return { digits, magnitude: integer.length - leadingZeros + Number(exponent) };
}

function compareDecimals(left: string, right: string): number {
  const a = normalizedDecimal(left);
  const b = normalizedDecimal(right);
  if (!(a.digits && b.digits)) return Number(Boolean(a.digits)) - Number(Boolean(b.digits));
  if (a.magnitude !== b.magnitude) return a.magnitude - b.magnitude;
  const length = Math.max(a.digits.length, b.digits.length);
  const first = a.digits.padEnd(length, "0");
  const second = b.digits.padEnd(length, "0");
  if (first === second) return 0;
  return first < second ? -1 : 1;
}

function decimal(minimum: string) {
  return z
    .string()
    .max(640)
    .regex(DECIMAL_PATTERN, "Enter a valid decimal.")
    .refine(
      (value) =>
        value.length <= 640 &&
        DECIMAL_PATTERN.test(value) &&
        compareDecimals(value, minimum) >= 0 &&
        compareDecimals(value, MAXIMUM_VALUE) <= 0,
      "Enter a decimal within the supported range."
    );
}

const price = decimal(MINIMUM_PRICE);
const quantity = decimal(MINIMUM_QUANTITY);

// The date input accepts any calendar date, so the server does too. The
// block code uses only the last two digits of the year.
const marked = z.iso.date().refine((value) => DATE_VALUE_PATTERN.test(value), "Enter a date.");

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
const notes = z
  .string()
  .refine(
    (value) => Array.from(value).length <= 1000 && !value.includes("\0"),
    "Notes must contain at most 1000 characters and no null characters."
  );
const common = {
  colourId: uuid,
  marked,
  notes,
  quarryId: uuid,
  requestId: uuid,
};

export const purchaseCreateSchema = z.discriminatedUnion("unit", [
  z.strictObject({
    ...common,
    lines: z.array(z.strictObject({ billedQuantity: quantity, price })).min(1),
    unit: z.literal("CBM"),
  }),
  z.strictObject({
    ...common,
    lines: z.array(z.strictObject({ price })).min(1),
    unit: z.literal("Lump sum"),
  }),
]);

export type PurchaseCreateInput = z.infer<typeof purchaseCreateSchema>;

const blockCode = z
  .string()
  .regex(/^[A-Za-z0-9]{2,8}-\d+(?:-\d{2})?$/, "Select a valid block code.");
const purchaseUpdateShared = {
  colourId: uuid,
  expectedVersion: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  marked,
  notes,
};
const purchaseBlocksMessage = "Add at least one block to this purchase.";

// An edit sends every block of the purchase: the shared details once, and each block's own price
// and, for CBM, its billed quantity.
export const purchaseUpdateSchema = z.discriminatedUnion("unit", [
  z.strictObject({
    ...purchaseUpdateShared,
    blocks: z
      .array(z.strictObject({ billedQuantity: quantity, blockCode, price }))
      .min(1, purchaseBlocksMessage),
    unit: z.literal("CBM"),
  }),
  z.strictObject({
    ...purchaseUpdateShared,
    blocks: z.array(z.strictObject({ blockCode, price })).min(1, purchaseBlocksMessage),
    unit: z.literal("Lump sum"),
  }),
]);

export type PurchaseUpdateInput = z.infer<typeof purchaseUpdateSchema>;
