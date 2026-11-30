import { formatFactoryCode } from "@/lib/factory/factory-codes";
import {
  decimal,
  type FactoryDraft,
  type FactoryRecords,
  formatSaleAllowance,
  money,
} from "@/lib/factory/factory-operations";
import { bookingTotals } from "@/lib/sales/sale-bookings";

export function getBookingLotLabel(id: string, records: FactoryRecords): string {
  const name = records.lots.find((lot) => lot.id === id)?.operation?.values.lotName;
  return `${formatFactoryCode(id)}${name ? ` · ${name}` : ""}`;
}

export function getBookingRecordSummary(
  draft: FactoryDraft,
  records: FactoryRecords
): [string, string][] {
  const totals = bookingTotals(draft);
  return [
    ["Lots", (draft.lotIds ?? []).map((id) => getBookingLotLabel(id, records)).join(", ") || "—"],
    ["Total slabs", String(totals.count)],
    ["Actual sq. ft.", decimal(totals.actual)],
    ["Billed sq. ft.", decimal(totals.billed)],
    ["Chargeable sq. ft.", decimal(totals.chargeable)],
    ["Allowance", formatSaleAllowance(totals.allowance)],
    ["Avg. selling price", totals.priced ? money(totals.average, 2) : "Pending pricing"],
    ["Sale value", totals.priced ? money(totals.revenue, 2) : "Pending pricing"],
  ];
}
