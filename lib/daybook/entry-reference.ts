import { daybookEntryIdSchema } from "@/lib/validations/daybook";

/** What an `entry=` address names: an entry id (the older form, still in sent notifications) or its number. */
export type DaybookEntryReference = { id: string; kind: "id" } | { kind: "number"; number: number };

/** The reference code an entry carries, `DBK-<number>`. */
export function daybookEntryCode(number: number): string {
  return `DBK-${number}`;
}

const CODE_PREFIX = /^dbk-/i;
const DIGITS = /^\d+$/;

/** Reads an `entry=` value: an entry id, or a reference code (`DBK-25`, any case) or a bare number (`25`). */
export function parseDaybookEntryReference(value: string): DaybookEntryReference | null {
  const text = value.trim();
  if (daybookEntryIdSchema.safeParse(text).success) return { id: text, kind: "id" };
  const digits = text.replace(CODE_PREFIX, "");
  if (!DIGITS.test(digits)) return null;
  const number = Number(digits);
  return Number.isSafeInteger(number) && number >= 1 ? { kind: "number", number } : null;
}
