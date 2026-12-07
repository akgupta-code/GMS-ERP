import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { TableBody, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import {
  decimal,
  type FactoryDraft,
  type FactoryRecords,
  getSalesTotals,
} from "@/lib/factory/factory-operations";
import { bookingTotals } from "@/lib/sales/sale-bookings";
import { formatAmount } from "@/utils/format-money";

/**
 * One lot row of the table, already resolved: the draft variant computes it here from the records,
 * the details sheet passes the server's figures.
 */
export interface BookingLotTotalRow {
  billedSqft: number;
  /** The lot reference, `LOT-n`. */
  lotId: string;
  lotName: string;
  /** The agreed rates the lot shows; `[]` reads `Pending pricing`. */
  prices: string[];
  /** The lot's value; `null` for an employee. */
  revenue: number | null;
  slabCount: number;
}

interface BookingLotTotalsViewProps {
  rows: readonly BookingLotTotalRow[];
  showPricing: boolean;
}

export function BookingLotTotalsView({ rows, showPricing }: BookingLotTotalsViewProps) {
  return (
    <Table aria-label="Lot-wise booking totals" tableId="booking-lot-totals-table">
      <TableHeader>
        <TableRow>
          <TableHead>Lot number & name</TableHead>
          <TableHead className="text-right">Slabs</TableHead>
          <TableHead className="text-right">Billed sq. ft.</TableHead>
          {showPricing === true && <TableHead className="text-right">Agreed ₹ / sq. ft.</TableHead>}
          {showPricing === true && <TableHead className="text-right">Sale value</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((lot) => (
          <TableRow key={lot.lotId}>
            <TableCell>
              {formatFactoryCode(lot.lotId)} · {lot.lotName.trim() || "—"}
            </TableCell>
            <TableCell className="text-right tabular-nums">{lot.slabCount}</TableCell>
            <TableCell className="text-right tabular-nums">{decimal(lot.billedSqft)}</TableCell>
            {showPricing === true && (
              <TableCell className="text-right tabular-nums">
                {lot.prices.length
                  ? lot.prices.map((price) => formatAmount(Number(price))).join(" / ")
                  : "Pending pricing"}
              </TableCell>
            )}
            {showPricing === true && (
              <TableCell className="text-right tabular-nums">
                {lot.prices.length ? formatAmount(lot.revenue ?? 0) : "Pending pricing"}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

interface BookingLotTotalsTableProps {
  draft: FactoryDraft;
  records: FactoryRecords;
  showPricing: boolean;
}

export function BookingLotTotalsTable({ draft, records, showPricing }: BookingLotTotalsTableProps) {
  const totals = bookingTotals(draft);
  const rows = totals.lots.map((lot): BookingLotTotalRow => {
    const lotName =
      records.lots.find((record) => record.id === lot.lotId)?.operation?.values.lotName ?? "";
    if (!draft.values.booking) {
      return {
        billedSqft: lot.area,
        lotId: lot.lotId,
        lotName,
        prices: lot.price ? [lot.price] : [],
        revenue: lot.revenue,
        slabCount: lot.count,
      };
    }
    const lines = draft.lines.filter(
      (line) => line.values.lot === lot.lotId && draft.selectedIds.includes(line.id)
    );
    const selectedIds = lines.map((line) => line.id);
    const sale = getSalesTotals({ ...draft, selectedIds }, records);
    const prices = [
      ...new Set(
        lines.map((line) => line.values.sellingPrice ?? draft.lotPrices?.[lot.lotId] ?? "")
      ),
    ].filter((price) => price.trim());
    return {
      billedSqft: sale.billed,
      lotId: lot.lotId,
      lotName,
      prices,
      revenue: sale.revenue,
      slabCount: sale.count,
    };
  });
  return <BookingLotTotalsView rows={rows} showPricing={showPricing} />;
}
