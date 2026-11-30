"use client";

import {
  BookingMeasurementTableShell,
  type MeasurementGroup,
} from "@/components/tables/booking-measurement-table-parts";
import type { FactoryLine } from "@/lib/factory/factory-operations";
import type { BookingUnit } from "@/types/sale-booking";
import type { SaleBookingDetailRow } from "@/types/sale-booking-detail";

/** The read-only sheet always renders inches; only the edit sheet varies its unit. */
const INCH: BookingUnit = "in";

interface BookingMeasurementReadTableProps {
  rows: readonly SaleBookingDetailRow[];
}

/** The server's measurement rows of a booking or a load, shown for reference rather than editing. */
export function BookingMeasurementReadTable({ rows }: BookingMeasurementReadTableProps) {
  const lines: FactoryLine[] = rows.map((row) => ({
    id: row.slabCode,
    values: {
      actualHeight: row.actualHeight,
      actualLength: row.actualLength,
      billedHeight: row.billedHeight,
      billedLength: row.billedLength,
      lot: `LOT-${row.lotNumber}`,
    },
  }));
  const areas = new Map(
    rows.map((row) => [row.slabCode, { actual: row.actualSqft, billed: row.billedSqft }])
  );
  const groups: MeasurementGroup[] = [["", lines]];
  return (
    <BookingMeasurementTableShell
      areas={areas}
      editable={false}
      groups={groups}
      selectable={false}
      selected={new Set<string>()}
      selectedCount={0}
      showActual
      unit={INCH}
    />
  );
}
