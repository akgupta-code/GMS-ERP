import {
  MAX_OPENING_BLOCK_YEAR,
  MIN_OPENING_BLOCK_YEAR,
  QUARRY_OPENING_BLOCK_NUMBER_KEY,
  QUARRY_OPENING_BLOCK_YEAR_KEY,
} from "@/constants/block-numbering";
import type { FactoryRecords } from "@/lib/factory/factory-operations";

const positiveIntegerPattern = /^\d+$/;
const fourDigitYearPattern = /^\d{4}$/;
const markedDatePattern = /^(\d{4})-\d{2}-\d{2}/;

export type BlockNumberingConfig =
  | { status: "legacy" }
  | { status: "configured"; startNumber: number; year: number }
  | { status: "invalid"; error: string };

interface NextBlockCodeInput {
  abbreviation: string;
  /** The highest existing serial for this quarry and year; omitted, the records are scanned. */
  highestSerial?: number;
  marked: string;
  offset?: number;
  records: FactoryRecords;
  values: Record<string, string>;
}

interface BlockCodeParts {
  abbreviation: string;
  serial: number | null;
  year: string;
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

function parseBlockCode(id: string): BlockCodeParts | null {
  const [abbreviation, serialText, year] = id.split("-");
  if (!(abbreviation && serialText && year)) {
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

function quarryAbbreviation(values: Record<string, string>): string {
  return typeof values.abbreviation === "string" ? values.abbreviation.trim() : "";
}

function hasBlocksForQuarryYear(
  abbreviation: string,
  year: number,
  records: FactoryRecords
): boolean {
  const code = yearCode(year);
  return records.blocks.some((block) => {
    const parts = parseBlockCode(block.id);
    return parts?.abbreviation === abbreviation && parts.year === code;
  });
}

function maxBlockSerial(abbreviation: string, year: number, records: FactoryRecords): number {
  const code = yearCode(year);
  let highest = 0;
  for (const block of records.blocks) {
    const parts = parseBlockCode(block.id);
    if (parts?.abbreviation === abbreviation && parts.year === code && parts.serial !== null) {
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
  const config = getBlockNumberingConfig(values);
  if (config.status === "invalid") {
    return "";
  }

  const configuredForYear = config.status === "configured" && config.year === markedYear;
  const sequence = config.status === "configured" && configuredForYear ? config.startNumber - 1 : 0;
  const existing = highestSerial ?? maxBlockSerial(abbreviation, markedYear, records);
  const nextSerial = Math.max(existing, sequence) + 1 + offset;

  if (!(Number.isSafeInteger(nextSerial) && nextSerial > 0)) {
    return "";
  }
  return `${abbreviation}-${nextSerial}-${yearCode(markedYear)}`;
}

/**
 * Opening settings cannot be added once blocks exist for that marking year, and
 * both values are locked once the configured year has its first block. A quarry
 * used only by transport rates can still be configured, so this deliberately
 * checks block use rather than master use in general.
 */
export function validateBlockNumberingSettings(
  currentValues: Record<string, string>,
  nextValues: Record<string, string>,
  records: FactoryRecords
): string | null {
  const current = getBlockNumberingConfig(currentValues);
  const next = getBlockNumberingConfig(nextValues);
  if (next.status === "invalid") {
    return next.error;
  }

  if (current.status === "configured") {
    const abbreviation = quarryAbbreviation(currentValues);
    const locked = hasBlocksForQuarryYear(abbreviation, current.year, records);
    const changed =
      next.status !== "configured" ||
      next.startNumber !== current.startNumber ||
      next.year !== current.year;
    if (locked && changed) {
      return `Opening block numbering is locked because blocks already exist for ${current.year}. It can only be changed before the first block of that year.`;
    }
  }

  if (next.status === "configured") {
    const abbreviation = quarryAbbreviation(nextValues);
    const unchanged =
      current.status === "configured" &&
      current.startNumber === next.startNumber &&
      current.year === next.year &&
      quarryAbbreviation(currentValues) === abbreviation;
    if (!unchanged && hasBlocksForQuarryYear(abbreviation, next.year, records)) {
      return `Blocks already exist for ${next.year}. An opening block number cannot be added retroactively.`;
    }
  }

  return null;
}
