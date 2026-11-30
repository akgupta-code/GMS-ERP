import {
  COMPACT_DISPLAY_DATE_FORMATTER,
  DISPLAY_DATE_FORMATTER,
  DISPLAY_TIME_FORMATTER,
} from "@/constants/date-time";

const TIMESTAMP_ZONE_PATTERN = /(?:Z|[+-]\d{2}:?\d{2})$/i;

export function formatDisplayDate(value: string | null | undefined): string {
  if (!value?.trim()) {
    return "—";
  }
  const date = new Date(`${value.trim().slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "—" : DISPLAY_DATE_FORMATTER.format(date);
}

export function formatCompactDisplayDate(value: string | null | undefined): string {
  if (!value?.trim()) {
    return "—";
  }
  const date = new Date(`${value.trim().slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  const year = String(date.getUTCFullYear()).slice(-2).padStart(2, "0");
  return `${COMPACT_DISPLAY_DATE_FORMATTER.format(date)} '${year}`;
}

export function formatDisplayDateTime(value: string | null | undefined): string {
  const timestamp = value?.trim();
  if (!timestamp?.includes("T")) {
    return formatDisplayDate(timestamp);
  }

  // Floating datetime-local values retain the entered clock time in every runtime.
  // Explicitly zoned timestamps are normalized to UTC rather than the server's timezone.
  const date = new Date(TIMESTAMP_ZONE_PATTERN.test(timestamp) ? timestamp : `${timestamp}Z`);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return `${DISPLAY_DATE_FORMATTER.format(date)}, ${DISPLAY_TIME_FORMATTER.format(date)}`;
}

export function formatCompactDisplayDateTime(value: string | null | undefined): string {
  const timestamp = value?.trim();
  if (!timestamp?.includes("T")) {
    return formatCompactDisplayDate(timestamp);
  }

  const date = new Date(TIMESTAMP_ZONE_PATTERN.test(timestamp) ? timestamp : `${timestamp}Z`);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  const year = String(date.getUTCFullYear()).slice(-2).padStart(2, "0");
  const compactDate = `${COMPACT_DISPLAY_DATE_FORMATTER.format(date)} '${year}`;
  const compactTime = DISPLAY_TIME_FORMATTER.format(date).replace(":00", "");
  return `${compactDate} · ${compactTime}`;
}
