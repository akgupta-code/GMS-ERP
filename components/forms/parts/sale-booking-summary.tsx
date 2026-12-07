import { SummaryValues } from "@/components/shared/summary-values";
import { BOOKING_FINANCIAL_COLUMNS } from "@/constants/sale-bookings";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import { bookingTotals } from "@/lib/sales/sale-bookings";
import type { AccessRole } from "@/lib/shell/access";
import { formatAmount } from "@/utils/format-money";
import { pluralize } from "@/utils/pluralize";
import { getBookingLotLabel, getBookingRecordSummary } from "@/utils/sale-booking-records";

interface SaleBookingSummaryProps {
  draft: FactoryDraft;
  records: FactoryRecords;
  role: AccessRole;
}

export function SaleBookingSummary({ draft, records, role }: SaleBookingSummaryProps) {
  const summary = getBookingRecordSummary(draft, records).filter(
    ([label]) =>
      label !== "Lots" && (role === "admin" || !BOOKING_FINANCIAL_COLUMNS.includes(label))
  );
  const totals = bookingTotals(draft);
  const value = (label: string) => summary.find(([name]) => name === label)?.[1] ?? "—";
  return (
    <aside
      aria-label="Booking summary"
      className="flex min-w-0 flex-col gap-4 border bg-card p-5 lg:sticky lg:top-0"
    >
      <h2 className="font-heading font-semibold text-base">
        {role === "admin" ? "Calculated summary" : "Operational summary"}
      </h2>
      <section>
        <h3 className="font-semibold text-sm">Selection</h3>
        <SummaryValues
          rows={[
            ["Total slabs", value("Total slabs")],
            ...(role === "admin"
              ? [["Actual area · sq. ft.", value("Actual sq. ft.")] as const]
              : []),
          ]}
        />
      </section>
      <section>
        <h3 className="font-semibold text-sm">Billing</h3>
        <SummaryValues
          rows={[
            ["Billed area · sq. ft.", value("Billed sq. ft.")],
            ...(role === "admin" ? [["Allowance", value("Allowance")] as const] : []),
            ["Chargeable area · sq. ft.", value("Chargeable sq. ft.")],
          ]}
        />
      </section>
      {role === "admin" ? (
        <section>
          <h3 className="font-semibold text-sm">Sale value</h3>
          <SummaryValues
            prominent="Total"
            rows={[
              ["Avg. selling price / sq. ft.", value("Avg. selling price")],
              ["Total", value("Sale value")],
            ]}
          />
        </section>
      ) : null}
      {totals.lots.length > 0 && (
        <details className="min-w-0 text-xs">
          <summary className="cursor-pointer py-2 font-medium outline-offset-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
            Selected lots · {totals.lots.length}
          </summary>
          <dl className="flex flex-col divide-y divide-border text-xs">
            {totals.lots.map((lot) => (
              <div className="flex flex-col gap-1 py-2" key={lot.lotId}>
                <dt className="wrap-break-word font-medium">
                  {getBookingLotLabel(lot.lotId, records)}
                </dt>
                <dd className="text-muted-foreground tabular-nums">
                  {pluralize(lot.count, "slab")}
                  {role === "admin"
                    ? ` · ${lot.price ? `${formatAmount(Number(lot.price))} / sq. ft.` : "Pending pricing"}`
                    : ""}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </aside>
  );
}
