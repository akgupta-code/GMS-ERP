"use client";

import { ChevronDownIcon } from "lucide-react";
import { BookingMeasurementReadTable } from "@/components/tables/booking-measurement-read-table";
import { decimal } from "@/lib/factory/factory-operations";
import type { SaleBookingDetailDispatch } from "@/types/sale-booking-detail";
import { formatCompactDisplayDate, formatDisplayDate } from "@/utils/format-date";
import { formatAmount } from "@/utils/format-money";

interface BookingDispatchHistoryTableProps {
  dispatches: readonly SaleBookingDetailDispatch[];
  showPricing: boolean;
}

interface BookingDispatchHistoryRowProps {
  dispatch: SaleBookingDetailDispatch;
  index: number;
  showPricing: boolean;
}

function BookingDispatchHistoryRow({
  dispatch,
  index,
  showPricing,
}: BookingDispatchHistoryRowProps) {
  return (
    <li className="min-w-0">
      <details className="group/dispatch min-w-0">
        <summary className="cursor-pointer list-none py-4 text-xs outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-3">
            <span className="min-w-0 flex-1 font-medium">Dispatch {index + 1}</span>
            <time
              className="shrink-0 whitespace-nowrap text-muted-foreground tabular-nums"
              dateTime={dispatch.dispatchedOn}
              title={formatDisplayDate(dispatch.dispatchedOn)}
            >
              {formatCompactDisplayDate(dispatch.dispatchedOn)}
            </time>
            <ChevronDownIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground group-open/dispatch:rotate-180"
            />
          </span>
          <span
            className="mt-3 grid grid-cols-2 gap-4 data-[pricing=true]:grid-cols-3"
            data-pricing={showPricing}
          >
            <span className="flex min-w-0 flex-col gap-1">
              <span className="text-muted-foreground">Slabs</span>
              <span className="font-medium text-sm tabular-nums">{dispatch.slabCount}</span>
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="text-muted-foreground">Billed sq. ft.</span>
              <span className="font-medium text-sm tabular-nums">
                {decimal(dispatch.billedSqft)}
              </span>
            </span>
            {showPricing ? (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-muted-foreground">Agreed amount</span>
                <span className="wrap-break-word font-medium text-sm tabular-nums">
                  {formatAmount(dispatch.revenue ?? 0)}
                </span>
              </span>
            ) : null}
          </span>
        </summary>
        <section
          aria-label={`Dispatch ${index + 1} measurements`}
          className="grid min-w-0 grid-cols-1 border-t pb-4"
        >
          <BookingMeasurementReadTable rows={dispatch.rows} />
        </section>
      </details>
    </li>
  );
}

export function BookingDispatchHistoryTable({
  dispatches,
  showPricing,
}: BookingDispatchHistoryTableProps) {
  return (
    <ol aria-label="Completed dispatches" className="min-w-0 divide-y divide-border">
      {dispatches.map((dispatch, index) => (
        <BookingDispatchHistoryRow
          dispatch={dispatch}
          index={index}
          key={dispatch.dispatchNumber}
          showPricing={showPricing}
        />
      ))}
    </ol>
  );
}
