import { CUBIC_CENTIMETRES_PER_CUBIC_METRE } from "@/constants/measurements";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, dimensionText } from "@/lib/factory/factory-operations";
import type { BlockPurchaseDetail, BlockPurchaseTableRow } from "@/types/block-purchases";
import { formatDisplayDate } from "@/utils/format-date";
import { formatAmount } from "@/utils/format-money";

/**
 * The block purchase sheet as a render input. Every value the row cannot prove stays `undefined`
 * and paints a skeleton; the detail read fills it in.
 */
export interface BlockPurchaseDetailView {
  /** The purchase's blocks in position order; detail-only. */
  batchBlockCodes?: string[];
  /** The purchase's unfiltered block count, the batch summary's first line. */
  batchBlockCount?: number;
  /** The purchase's summed billed quantity, or `—`. */
  batchTotalBilled?: string;
  /** `formatAmount` text of the purchase's summed cost, or `—` when masked. */
  batchTotalCost?: string;
  billedQuantity?: string;
  colourName?: string;
  /** `dimensionText` text of the receipt line's stored dimensions. */
  dimensions?: string;
  /** `formatDisplayDate` text of the purchase's marking date. */
  marked?: string;
  measured?: boolean;
  notes?: string;
  /** `formatAmount` text of the price per unit, or `—` when masked. */
  price?: string;
  /** `formatFactoryCode` text of the `PUR-n` batch. */
  purchaseBatch?: string;
  quarryName?: string;
  received?: boolean;
  /** `Marked`, `Received`, `In lot`, `Sold` or `Scrapped`. */
  status?: string;
  unit?: string;
  /** `volume − billed quantity`, or `—` when it does not apply. */
  variance?: string;
  /** The receipt line's volume. */
  volume?: string;
}

/** A row-less open: nothing is known until the detail read lands. */
export const BLOCK_PURCHASE_DETAIL_SKELETON: BlockPurchaseDetailView = {};

/** One receipt line's stored dimensions: exact decimal centimetres, or null before it is read. */
interface ReceiptDimensions {
  height: string | null;
  length: string | null;
  width: string | null;
}

/** Every m³ figure the sheet prints: the volume, the variance and the batch total. */
function cubicMetres(value: number): string {
  return `${decimal(value, 3)} m³`;
}

/**
 * A receipt line's dimensions. Both reads return the same stored `numeric` as `::text`, so the
 * row's digits are already the detail's digits and neither is trimmed.
 */
function receivingDimensions(line: ReceiptDimensions): string {
  return dimensionText({
    height: line.height ?? "",
    length: line.length ?? "",
    width: line.width ?? "",
  });
}

export function blockPurchaseDetailView(detail: BlockPurchaseDetail): BlockPurchaseDetailView {
  return {
    batchBlockCodes: detail.batch.blockCodes,
    batchBlockCount: detail.batch.blockCodes.length,
    batchTotalBilled:
      detail.batch.totalBilled === null ? "—" : cubicMetres(Number(detail.batch.totalBilled)),
    batchTotalCost: detail.batch.totalCost === null ? "—" : formatAmount(detail.batch.totalCost),
    billedQuantity:
      detail.hasBilledQuantity && detail.billedQuantity !== null
        ? cubicMetres(Number(detail.billedQuantity))
        : "—",
    colourName: detail.colourName,
    dimensions: detail.receiving.received ? receivingDimensions(detail.receiving) : undefined,
    marked: formatDisplayDate(detail.marked),
    measured: detail.receiving.measured,
    notes: detail.notes,
    price: detail.price === null ? "—" : formatAmount(detail.price),
    purchaseBatch: formatFactoryCode(`PUR-${detail.purchaseNumber}`),
    quarryName: detail.quarryName,
    received: detail.receiving.received,
    status: detail.status,
    unit: detail.unit,
    variance:
      detail.receiving.variance === null ? "—" : cubicMetres(Number(detail.receiving.variance)),
    volume:
      detail.receiving.volume === null ? undefined : cubicMetres(Number(detail.receiving.volume)),
  };
}

/**
 * The receipt line's own measurements. `receipt_lines.purchase_block_id` is unique, so the row
 * read's newest-line join and the detail read's single-line select name the same stored `numeric`
 * dimensions; the volume is the same `length × width × height ÷ 1 000 000` double in the same
 * order, and the variance subtracts the same billed quantity.
 */
function receivingPreview(
  line: ReceiptDimensions | null,
  billedQuantity: string | null,
  hasBilledQuantity: boolean
): Partial<BlockPurchaseDetailView> {
  if (line === null) {
    return { measured: false };
  }
  const measured = [line.length, line.width, line.height].every((value) => Number(value) > 0);
  if (!measured) {
    return { measured };
  }
  const volume =
    (Number(line.length) * Number(line.width) * Number(line.height)) /
    CUBIC_CENTIMETRES_PER_CUBIC_METRE;
  const variance =
    hasBilledQuantity && billedQuantity !== null ? volume - Number(billedQuantity) : null;
  return {
    dimensions: receivingDimensions(line),
    measured: true,
    variance: variance === null ? "—" : cubicMetres(variance),
    volume: cubicMetres(volume),
  };
}

/**
 * The row's own first paint. The purchase's quarry, colour, `PUR-n` batch, pricing unit, marking
 * date, status and this block's price and billed quantity are the same columns both reads return;
 * the block count is the read's own unfiltered purchase group, the same set as the detail's batch.
 * A single-block purchase makes the batch's sums that one block's own figures: a one-term window
 * sum is its operand. The batch codes and the notes are detail-only.
 */
export function blockPurchasePreview(row: BlockPurchaseTableRow): BlockPurchaseDetailView {
  const { billedQuantity } = row;
  const hasBilledQuantity =
    row.unit === "CBM" && billedQuantity !== null && Number(billedQuantity) > 0;
  return {
    batchBlockCount: row.groupTotalCount,
    billedQuantity: hasBilledQuantity ? cubicMetres(Number(billedQuantity)) : "—",
    colourName: row.colourName,
    marked: formatDisplayDate(row.marked),
    price: row.price === null ? "—" : formatAmount(row.price),
    purchaseBatch: formatFactoryCode(`PUR-${row.purchaseNumber}`),
    quarryName: row.quarryName,
    received: row.received !== null,
    ...(row.groupTotalCount === 1
      ? {
          batchTotalBilled: hasBilledQuantity ? cubicMetres(Number(billedQuantity)) : "—",
          batchTotalCost: row.purchaseCost === null ? "—" : formatAmount(row.purchaseCost),
        }
      : {}),
    status: row.status,
    unit: row.unit,
    ...receivingPreview(row.received, billedQuantity, hasBilledQuantity),
  };
}
