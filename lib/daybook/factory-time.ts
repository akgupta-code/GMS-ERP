import { DISPLAY_DATE_FORMATTER } from "@/constants/date-time";

/** The factory's clock. The server sets each entry's day and time on this zone. */
export const FACTORY_TIME_ZONE = "Asia/Kolkata";

const TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  timeZone: FACTORY_TIME_ZONE,
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  month: "short",
  timeZone: FACTORY_TIME_ZONE,
  year: "numeric",
});

const DAY_PARTS_FORMATTER = new Intl.DateTimeFormat("en-US", {
  day: "2-digit",
  month: "2-digit",
  timeZone: FACTORY_TIME_ZONE,
  year: "numeric",
});

/** `HH:mm` on the factory clock. */
export function formatFactoryTime(iso: string): string {
  return TIME_FORMATTER.format(new Date(iso));
}

/** `03 Dec 2026, 14:05` on the factory clock. */
export function formatFactoryDateTime(iso: string): string {
  return DATE_TIME_FORMATTER.format(new Date(iso));
}

/** The factory day a moment falls on, as `YYYY-MM-DD`. */
export function factoryDayKey(date: Date = new Date()): string {
  const parts = DAY_PARTS_FORMATTER.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** The day before a `YYYY-MM-DD` key, as the same format. */
export function previousDayKey(key: string): string {
  const [year = 1970, month = 1, day = 1] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

/** A `YYYY-MM-DD` key as a date label, such as `02 Dec 2026`. */
export function formatDayKey(key: string): string {
  return DISPLAY_DATE_FORMATTER.format(new Date(`${key}T00:00:00Z`));
}
