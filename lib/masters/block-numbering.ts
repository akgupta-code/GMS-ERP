import {
  MAX_OPENING_BLOCK_YEAR,
  MIN_OPENING_BLOCK_YEAR,
  QUARRY_OPENING_BLOCK_NUMBER_KEY,
  QUARRY_OPENING_BLOCK_YEAR_KEY,
} from "@/constants/block-numbering";
import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { MasterRecord } from "@/lib/masters/master-data";

const positiveIntegerPattern = /^\d+$/;
const fourDigitYearPattern = /^\d{4}$/;
const markedDatePattern = /^(\d{4})-\d{2}-\d{2}/;

export type BlockNumberingConfig =
  | { status: "legacy" }
  | { status: "configured"; startNumber: number; year: number }
  | { status: "invalid"; error: string };

/**
 * How the server numbers blocks. `per_year` is the rule codes were issued under (`ABBR-n-YY`);
 * `per_quarry` numbers across all years and drops the year (`ABBR-n`). The server states which
 * rule is active, so the form predicts the code the server will assign.
 */
export type BlockNumberingRule = "per_year" | "per_quarry";

interface NextBlockCodeInput {
  abbreviation: string;
  /** The highest existing serial for this quarry (and year, per_year); omitted, the records are scanned. */
  highestSerial?: number;
  marked: string;
  numbering?: BlockNumberingRule;
  offset?: number;
  records: FactoryRecords;
  values: Record<string, string>;
}

interface BlockCodeParts {
  abbreviation: string;
  serial: number | null;
  /** The two-digit marking year; absent on a code issued without one. */
  year: string | undefined;
}

function parseOpeningBlockNumber(value: string | undefined): number | null {
  const normalized = value?.trim() ?? "";
  if (!positiveIntegerPattern.test(normalized)) {
    return null;
  }
  const number = Number(normalized);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function parseOpeningBlockYear(value: string | undefined): number | null {
  const normalized = value?.trim() ?? "";
  if (!fourDigitYearPattern.test(normalized)) {
    return null;
  }
  const year = Number(normalized);
  return Number.isInteger(year) && year >= MIN_OPENING_BLOCK_YEAR && year <= MAX_OPENING_BLOCK_YEAR
    ? year
    : null;
}

export function getBlockNumberingConfig(values: Record<string, string>): BlockNumberingConfig {
  const numberText = values[QUARRY_OPENING_BLOCK_NUMBER_KEY]?.trim() ?? "";
  const yearText = values[QUARRY_OPENING_BLOCK_YEAR_KEY]?.trim() ?? "";

  if (!(numberText || yearText)) {
    return { status: "legacy" };
  }
  if (!(numberText && yearText)) {
    return {
      error:
        "Set both the starting block number and the opening marking year, or leave both empty.",
      status: "invalid",
    };
  }

  const startNumber = parseOpeningBlockNumber(numberText);
  if (startNumber === null) {
    return {
      error: "Enter a positive whole number for the starting block number.",
      status: "invalid",
    };
  }

  const year = parseOpeningBlockYear(yearText);
  if (year === null) {
    return {
      error: `Enter a 4-digit opening marking year from ${MIN_OPENING_BLOCK_YEAR} to ${MAX_OPENING_BLOCK_YEAR}.`,
      status: "invalid",
    };
  }

  return { startNumber, status: "configured", year };
}

export function validateBlockNumberingConfig(values: Record<string, string>): string | null {
  const config = getBlockNumberingConfig(values);
  return config.status === "invalid" ? config.error : null;
}

/**
 * True once blocks exist for the quarry's configured opening year: the read reports the years that
 * own a serial series, and block codes carry the two-digit year.
 */
export function isQuarryNumberingLocked(record: MasterRecord): boolean {
  const year = parseOpeningBlockYear(record.values[QUARRY_OPENING_BLOCK_YEAR_KEY]);
  return (
    year !== null &&
    (record.allocatedYears ?? []).some((allocated) => allocated % 100 === year % 100)
  );
}

function parseBlockCode(id: string): BlockCodeParts | null {
  const [abbreviation, serialText, year] = id.split("-");
  if (!(abbreviation && serialText)) {
    return null;
  }
  const serial = Number(serialText);
  return {
    abbreviation,
    serial: Number.isSafeInteger(serial) && serial > 0 ? serial : null,
    year,
  };
}

function yearCode(year: number): string {
  return String(year % 100).padStart(2, "0");
}

/**
 * The highest serial the loaded blocks carry for a quarry. `code` limits the scan to one two-digit
 * year; null scans every year, which is the quarry-wide rule.
 */
function maxBlockSerial(
  abbreviation: string,
  code: string | null,
  records: FactoryRecords
): number {
  let highest = 0;
  for (const block of records.blocks) {
    const parts = parseBlockCode(block.id);
    // A code without a year belongs to the quarry, so it counts for every year.
    const inScope = code === null || parts?.year === undefined || parts.year === code;
    if (parts?.abbreviation === abbreviation && inScope && parts.serial !== null) {
      highest = Math.max(highest, parts.serial);
    }
  }
  return highest;
}

function parseMarkedYear(marked: string): number | null {
  const match = marked.match(markedDatePattern);
  return match ? Number(match[1]) : null;
}

/**
 * Returns the next code, or an empty string when the marked year is unavailable or
 * the quarry's opening configuration is invalid. Never falls back to serial 1 for
 * a malformed configuration.
 */
export function getNextBlockCodeForQuarry({
  abbreviation,
  highestSerial,
  marked,
  numbering = "per_year",
  offset = 0,
  records,
  values,
}: NextBlockCodeInput): string {
  if (!(abbreviation.trim() && Number.isSafeInteger(offset) && offset >= 0)) {
    return "";
  }
  const markedYear = parseMarkedYear(marked);
  if (markedYear === null) {
    return "";
  }
  if (numbering === "per_quarry") {
    return nextQuarryBlockCode({ abbreviation, highestSerial, offset, records, values });
  }
  const config = getBlockNumberingConfig(values);
  if (config.status === "invalid") {
    return "";
  }

  const configuredForYear = config.status === "configured" && config.year === markedYear;
  const sequence = config.status === "configured" && configuredForYear ? config.startNumber - 1 : 0;
  const existing = highestSerial ?? maxBlockSerial(abbreviation, yearCode(markedYear), records);
  const nextSerial = Math.max(existing, sequence) + 1 + offset;

  if (!(Number.isSafeInteger(nextSerial) && nextSerial > 0)) {
    return "";
  }
  return `${abbreviation}-${nextSerial}-${yearCode(markedYear)}`;
}

/**
 * The per-quarry rule: one serial series for the quarry across every year. The opening number is
 * the first serial the quarry issues, whatever the marking date, so it only raises the floor.
 */
function nextQuarryBlockCode({
  abbreviation,
  highestSerial,
  offset,
  records,
  values,
}: {
  abbreviation: string;
  highestSerial?: number;
  offset: number;
  records: FactoryRecords;
  values: Record<string, string>;
}): string {
  const numberText = values[QUARRY_OPENING_BLOCK_NUMBER_KEY]?.trim() ?? "";
  const startNumber = numberText ? parseOpeningBlockNumber(numberText) : null;
  if (numberText && startNumber === null) {
    return "";
  }
  const existing = highestSerial ?? maxBlockSerial(abbreviation, null, records);
  const floor = startNumber === null ? 0 : startNumber - 1;
  const nextSerial = Math.max(existing, floor) + 1 + offset;
  if (!(Number.isSafeInteger(nextSerial) && nextSerial > 0)) {
    return "";
  }
  return `${abbreviation}-${nextSerial}`;
}
