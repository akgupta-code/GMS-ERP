import type { PageSize } from "@/lib/factory/data";

export interface ReceiptLine {
  blockCode: string;
  /** Exact decimal text, centimetres. */
  height: string;
  length: string;
  width: string;
}

export interface Receipt {
  carrierId: string;
  carrierName: string;
  createdAt: string;
  id: string;
  lines: ReceiptLine[];
  notes: string;
  quarryId: string;
  quarryName: string;
  receiptNumber: number;
  /** Floating local date and time, `YYYY-MM-DDTHH:MM`, like a datetime-local input. */
  receivedAt: string;
  /** Exact decimal text; null when the reader is not an admin (delivery cost is admin-only). */
  transportCharge: string | null;
  updatedAt: string;
  /** The uppercase vehicle number; absent on reads that do not carry the column. */
  vehicleNo?: string | null;
  version: number;
}

/** One receipt line as the paged read returns it, for the record the phone list renders. */
export interface ReceiptTableLine {
  blockCode: string;
  height: string;
  length: string;
  width: string;
}

/** One receipt row of the paged read, every displayed cell already computed by the server. */
export interface ReceiptTableRow {
  blockCodes: string[];
  /** An administrator may delete it: no block is dressed (`delete_receipt`'s own test). */
  canDelete: boolean;
  carrierName: string;
  /** `RCV-n`, the record id the editor and the details sheet address. */
  id: string;
  legacyDimensions: boolean;
  lines: ReceiptTableLine[];
  /** The first selected block's colour, else `Mixed granite`. */
  material: string;
  quarryName: string;
  receiptId: string;
  /** Floating local date and time, `YYYY-MM-DDTHH:MM`, as the datetime-local input wrote it. */
  receivedAt: string;
  /** Frozen delivery charge as exact decimal text; null for a non-admin reader. */
  transportCharge: string | null;
  /** The uppercase vehicle number, null when none was entered. */
  vehicleNo: string | null;
  /** The receipt's stored version, which a delete addresses. */
  version: number;
  /** Summed actual volume in m³ as exact decimal text; null while any block is unmeasured. */
  volume: string | null;
}

export interface ReceiptTablePage {
  receipts: ReceiptTableRow[];
  total: number;
}

export interface ReceiptTableParams {
  facets: {
    carrier: string[];
    colour: string[];
    measurement: string[];
    quarry: string[];
  };
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  to: string | null;
}

/** One receipt line as the details sheet renders it. */
export interface ReceiptDetailLine {
  blockCode: string;
  /** Exact decimal text, centimetres. */
  height: string;
  length: string;
  measured: boolean;
  /** `length × width × height ÷ 1 000 000` as double text; null unless measured. */
  volume: string | null;
  width: string;
}

/** One receipt details sheet: every displayed figure the server computes. */
export interface ReceiptDetail {
  carrierName: string;
  /** The received blocks in line order. */
  lines: ReceiptDetailLine[];
  measured: boolean;
  notes: string;
  quarryName: string;
  receiptNumber: number;
  /** Floating local date and time, `YYYY-MM-DDTHH:MM`, as the datetime-local input wrote it. */
  receivedAt: string;
  /** Frozen delivery charge as exact decimal text; null for a non-admin reader. */
  transportCharge: string | null;
  /** The uppercase vehicle number, null when none was entered. */
  vehicleNo: string | null;
  /** Summed received volume in m³ as double text; null while any line is unmeasured. */
  volume: string | null;
}

/** The unfiltered options the filter sheet lists. Measurement values are the closed labels. */
export interface ReceiptFilterOptions {
  carriers: string[];
  colours: string[];
  quarries: string[];
}

export interface ReceiptCreated {
  receiptId: string;
  receiptNumber: number;
  version: number;
}

export interface ReceiptUpdated {
  receiptCode: string;
  receiptId: string;
  receiptNumber: number;
  version: number;
}

/** One unreceived block of the chosen quarry, as the receiving form's block list reads it. */
export interface ReceivingBlockCandidate {
  blockCode: string;
  /** The block's position in its purchase, with `purchaseNumber` the list's order. */
  blockPosition: number;
  /** The purchase's colour name, the label's material. */
  colour: string;
  /** Marking date, `YYYY-MM-DD`. */
  marked: string;
  purchaseNumber: number;
  /** The purchase's quarry name, the label's party. */
  quarry: string;
}
