"use client";

import { useId } from "react";
import { BookingMeasurementEditTable } from "@/components/tables/booking-measurement-edit-table";
import { Skeleton } from "@/components/ui/skeleton";
import { decimal, type FactoryDraft, type FactoryRecords } from "@/lib/factory/factory-operations";
import { bookingArea } from "@/lib/sales/sale-bookings";
import type { AccessRole } from "@/lib/shell/access";
import type { BookingUnit } from "@/types/sale-booking";
import { pluralize } from "@/utils/pluralize";
import { getBookingLotLabel } from "@/utils/sale-booking-records";

interface BookingLotMeasurementsProps {
  draft: FactoryDraft;
  /** The picked lot's member slabs are still being read; the table shows its loading row. */
  loading?: boolean;
  lotId: string;
  onChange: (draft: FactoryDraft) => void;
  onValueChange: (key: string, value: string) => void;
  records: FactoryRecords;
  role: AccessRole;
  unit: BookingUnit;
}

export function BookingLotMeasurements({
  draft,
  loading = false,
  lotId,
  onChange,
  onValueChange,
  records,
  role,
  unit,
}: BookingLotMeasurementsProps) {
  const headingId = useId();
  const lot = records.lots.find((record) => record.id === lotId);
  const lines = draft.lines.filter((line) => line.values.lot === lotId);
  const selected = new Set(draft.selectedIds);
  const included = lines.filter((line) => selected.has(line.id));
  const measured = included.filter((line) => bookingArea(line.values, "billed") > 0).length;
  const actual = included.reduce((sum, line) => sum + bookingArea(line.values, "actual"), 0);
  const billed = included.reduce((sum, line) => sum + bookingArea(line.values, "billed"), 0);
  if (loading) {
    return (
      <section
        aria-busy="true"
        aria-label="Loading lot slabs"
        className="flex min-w-0 flex-col gap-3"
      >
        <div className="flex flex-wrap items-baseline gap-2">
          <Skeleton aria-hidden="true" className="h-4 w-40" />
        </div>
        <div className="border bg-card px-2 py-3">
          <Skeleton aria-hidden="true" className="h-4 w-full max-w-72" />
        </div>
      </section>
    );
  }
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 className="wrap-break-word font-semibold text-sm" id={headingId}>
            {getBookingLotLabel(lotId, records)}
          </h2>
          {Boolean(lot?.material) && (
            <p className="flex min-w-0 items-baseline gap-2 text-muted-foreground text-xs">
              <span aria-hidden="true">·</span>
              <span className="wrap-break-word">{lot?.material}</span>
            </p>
          )}
        </div>
        <p className="text-muted-foreground text-xs tabular-nums">
          {included.length} selected · {measured} measured
        </p>
      </div>
      <div className="border bg-card">
        <div className="max-h-96 overflow-auto [&_[data-slot=table-container]]:overflow-visible">
          <BookingMeasurementEditTable
            draft={draft}
            lotId={lotId}
            onChange={onChange}
            onValueChange={onValueChange}
            showActual={role === "admin"}
            unit={unit}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-2 py-2">
          <p className="text-muted-foreground text-xs tabular-nums">
            Lot totals · {pluralize(included.length, "included slab")}
          </p>
          <dl className="ml-auto flex flex-wrap gap-x-5 gap-y-2 text-xs">
            {(
              [
                ...(role === "admin" ? [["Actual sq. ft.", actual] as const] : []),
                ["Billed sq. ft.", billed],
              ] as const
            ).map(([label, value]) => (
              <div className="flex items-baseline gap-2" key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium tabular-nums">{decimal(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
