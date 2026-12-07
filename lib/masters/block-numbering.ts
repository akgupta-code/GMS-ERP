import { QUARRY_OPENING_BLOCK_NUMBER_KEY } from "@/constants/block-numbering";
import type { FactoryRecords } from "@/lib/factory/factory-operations";

const positiveIntegerPattern = /^\d+$/;
const markedDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export type BlockNumberingConfig =
  | { status: "legacy" }
  | { startNumber: number; status: "configured" }
  | { error: string; status: "invalid" };

interface NextBlockCodeInput {
  abbreviation: string;
  /** The highest serial the quarry has issued, across every year and including deleted blocks. */
  highestSerial?: number;
  marked: string;
  offset?: number;
  /** The loaded blocks, read only when the caller has no server mark. */
  records?: FactoryRecords;
  values: Record<string, string>;
}

function parseStartNumber(value: string | undefined): number | null {
  const normalized = value?.trim() ?? "";
  if (!positiveIntegerPattern.test(normalized)) {
    return null;
  }
  const number = Number(normalized);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

export function getBlockNumberingConfig(values: Record<string, string>): BlockNumberingConfig {
  const text = values[QUARRY_OPENING_BLOCK_NUMBER_KEY]?.trim() ?? "";
  if (!text) {
    return { status: "legacy" };
  }
  const startNumber = parseStartNumber(text);
  if (startNumber === null) {
    return {
      error: "Enter a positive whole number for the starting block number.",
      status: "invalid",
    };
  }
  return { startNumber, status: "configured" };
}

export function validateBlockNumberingConfig(values: Record<string, string>): string | null {
  const config = getBlockNumberingConfig(values);
  return config.status === "invalid" ? config.error : null;
}

/** The highest serial the loaded blocks carry for a quarry, across every year. */
function highestLoadedSerial(abbreviation: string, records: FactoryRecords | undefined): number {
  let highest = 0;
  for (const block of records?.blocks ?? []) {
    const [blockAbbreviation, serialText] = block.id.split("-");
    const serial = Number(serialText);
    if (blockAbbreviation === abbreviation && Number.isSafeInteger(serial) && serial > 0) {
      highest = Math.max(highest, serial);
    }
  }
  return highest;
}

/**
 * Returns the next block code, `ABBR-n`, or an empty string when the marking date is not a date
 * yet or the quarry's starting number is invalid. Numbering runs across every year: the next
 * serial is one past the highest the quarry has ever issued, and never below its starting number.
 */
export function getNextBlockCodeForQuarry({
  abbreviation,
  highestSerial,
  marked,
  offset = 0,
  records,
  values,
}: NextBlockCodeInput): string {
  if (!(abbreviation.trim() && Number.isSafeInteger(offset) && offset >= 0)) {
    return "";
  }
  if (!markedDatePattern.test(marked)) {
    return "";
  }
  const config = getBlockNumberingConfig(values);
  if (config.status === "invalid") {
    return "";
  }
  const floor = config.status === "configured" ? config.startNumber - 1 : 0;
  const existing = highestSerial ?? highestLoadedSerial(abbreviation, records);
  const nextSerial = Math.max(existing, floor) + 1 + offset;
  if (!(Number.isSafeInteger(nextSerial) && nextSerial > 0)) {
    return "";
  }
  return `${abbreviation}-${nextSerial}`;
}
