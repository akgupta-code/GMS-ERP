import { decimal, dimensionText } from "@/lib/factory/factory-operations";
import type { ReceiptDetail, ReceiptTableRow } from "@/types/receipt";
import { trimNumericText } from "@/utils/exact-decimal";
import { formatDisplayDateTime } from "@/utils/format-date";
import { formatAmount } from "@/utils/format-money";

interface ReceiptLineDimensions {
  height: string;
  length: string;
  width: string;
}

/** One received block: its stored code, the printed dimensions and the measurement state. */
export interface ReceiptLineView {
  blockCode: string;
  dimensions: string;
  measured: boolean;
  /** The line's own volume, `undefined` until the detail read supplies it. */
  volume?: string;
}

/**
 * The receipt sheet as a render input. Every value the row cannot supply stays `undefined` and
 * paints a skeleton; the detail read fills it in.
 */
export interface ReceiptDetailView {
  carrierName?: string;
  lines?: ReceiptLineView[];
  notes?: string;
  quarryName?: string;
  /** `formatDisplayDateTime` text. */
  receivedAt?: string;
  /** `formatAmount` text, or `—` when the reader may not see the delivery charge. */
  transportCharge?: string;
  /** The vehicle number, or `—` when none was entered. */
  vehicleNo?: string;
  /** The summary card's text: the volume, or the pending marker. */
  volumeText?: string;
}

/** A row-less open: nothing is known until the detail read lands. */
export const RECEIPT_DETAIL_SKELETON: ReceiptDetailView = {};

/**
 * The summary card. Both reads return the receipt's cumulative line volumes as `double
 * precision` text in line order with `extra_float_digits = 3` (`query_receipts` and
 * `get_receipt_detail`), so `decimal(Number(volume), 3)` prints the same digits from either.
 */
function volumeText(volume: string | null): string {
  return volume === null ? "Pending measurement" : `${decimal(Number(volume), 3)} m³`;
}

/**
 * A received block's dimensions. The row read carries `trim_scale` text and the detail read the
 * stored `numeric` text; trimming both makes the shared formatter print identical digits.
 */
function dimensionsText(dimensions: ReceiptLineDimensions): string {
  return dimensionText({
    height: trimNumericText(dimensions.height),
    length: trimNumericText(dimensions.length),
    width: trimNumericText(dimensions.width),
  });
}

/** The database's own measurement test: every dimension above zero. */
function lineMeasured(dimensions: ReceiptLineDimensions): boolean {
  return [dimensions.length, dimensions.width, dimensions.height].every(
    (value) => Number(value) > 0
  );
}

export function receiptDetailView(detail: ReceiptDetail): ReceiptDetailView {
  return {
    carrierName: detail.carrierName,
    lines: detail.lines.map((line) => ({
      blockCode: line.blockCode,
      dimensions: dimensionsText(line),
      measured: line.measured,
      ...(line.volume === null ? {} : { volume: `${decimal(Number(line.volume), 3)} m³` }),
    })),
    notes: detail.notes,
    quarryName: detail.quarryName,
    receivedAt: formatDisplayDateTime(detail.receivedAt),
    transportCharge: detail.transportCharge === null ? "—" : formatAmount(detail.transportCharge),
    vehicleNo: detail.vehicleNo ?? "—",
    volumeText: detail.measured ? volumeText(detail.volume) : "Pending measurement",
  };
}

/** The row's own first paint: everything the paged read already carries. */
export function receiptPreview(row: ReceiptTableRow): ReceiptDetailView {
  return {
    carrierName: row.carrierName,
    lines: row.lines.map((line) => ({
      blockCode: line.blockCode,
      dimensions: dimensionsText(line),
      measured: lineMeasured(line),
    })),
    quarryName: row.quarryName,
    receivedAt: formatDisplayDateTime(row.receivedAt),
    transportCharge: row.transportCharge === null ? "—" : formatAmount(row.transportCharge),
    vehicleNo: row.vehicleNo ?? "—",
    volumeText: volumeText(row.volume),
  };
}
