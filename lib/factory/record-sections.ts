import {
  type FactoryRecord,
  type FactorySectionId,
  formatFactoryRecordDate,
} from "@/lib/factory/data";
import { formatCompactDisplayDate } from "@/utils/format-date";

export type RecordSection = FactorySectionId | "bookings" | "dispatches";

export function isBookingSection(section: RecordSection): section is "bookings" | "dispatches" {
  return section === "bookings" || section === "dispatches";
}

export function formatTableRecordDate(section: RecordSection, record: FactoryRecord): string {
  if (section === "dispatches") return record.date ? formatCompactDisplayDate(record.date) : "—";
  return isBookingSection(section)
    ? formatCompactDisplayDate(record.date)
    : formatFactoryRecordDate(section, record);
}
