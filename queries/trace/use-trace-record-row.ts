"use client";

import { useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { INITIAL_TABLE_FILTERS } from "@/constants/record-table";
import {
  blockPurchaseRecord,
  bookingRecord,
  dressingRecord,
  lotRecord,
  processingRecord,
  receiptRecord,
  saleRecord,
  sawingRecord,
  slabRecord,
} from "@/lib/factory/record-mappers";
import {
  blockPurchaseTableParams,
  dressingTableParams,
  lotTableParams,
  processingTableParams,
  receiptTableParams,
  saleBookingTableParams,
  saleTableParams,
  sawingTableParams,
  slabTableParams,
} from "@/lib/factory/record-table-params";
import { useTableSettingsStore } from "@/lib/stores/table-settings-store";
import { useDressingTable } from "@/queries/dressing/use-dressing-table";
import { useLotTable } from "@/queries/lots/use-lot-table";
import { useProcessingTable } from "@/queries/processing/use-processing-table";
import { useBlockPurchaseTable } from "@/queries/purchases/use-block-purchase-table";
import { useReceiptTable } from "@/queries/receipts/use-receipt-table";
import { useSaleBookingTable } from "@/queries/sale-bookings/use-sale-booking-table";
import { useSaleTable } from "@/queries/sales/use-sale-table";
import { useSawingTable } from "@/queries/sawing/use-sawing-table";
import { useSlabTable } from "@/queries/slabs/use-slab-table";

export type TraceRowKind =
  | "block"
  | "receipt"
  | "dressing"
  | "sawing"
  | "lot"
  | "booking"
  | "sale"
  | "slab"
  | "processing";

/**
 * The module table row a trace node's record comes from, read by the same table hook and key the
 * module page uses. The exact code is the only match, never the first search result.
 */
export function useTraceRecordRow(kind: TraceRowKind, code: string) {
  const userId = useSessionUserId();
  const { role } = useRole();
  const pageSize = useTableSettingsStore((state) => state.pageSize);
  const filters = useMemo(
    () => ({ ...INITIAL_TABLE_FILTERS, pageSize, search: code }),
    [code, pageSize]
  );
  const block = useBlockPurchaseTable(
    userId,
    blockPurchaseTableParams(filters, code, null),
    kind === "block"
  );
  const receipt = useReceiptTable(userId, receiptTableParams(filters, code), kind === "receipt");
  const dressing = useDressingTable(
    userId,
    dressingTableParams(filters, code),
    kind === "dressing"
  );
  const sawing = useSawingTable(userId, sawingTableParams(filters, code), kind === "sawing");
  const lot = useLotTable(userId, lotTableParams(filters, code), kind === "lot");
  const booking = useSaleBookingTable(
    userId,
    saleBookingTableParams(filters, code, null),
    kind === "booking"
  );
  const sale = useSaleTable(userId, saleTableParams(filters, code, null), kind === "sale");
  const slab = useSlabTable(userId, slabTableParams(filters, code), kind === "slab");
  const processing = useProcessingTable(
    userId,
    processingTableParams(filters, code),
    kind === "processing"
  );

  switch (kind) {
    case "block": {
      const row = block.data?.rows.find((item) => item.blockCode === code);
      return row ? blockPurchaseRecord(row, role) : undefined;
    }
    case "receipt": {
      const row = receipt.data?.receipts.find((item) => item.id === code);
      return row ? receiptRecord(row, role) : undefined;
    }
    case "dressing": {
      const row = dressing.data?.rows.find((item) => item.dressingCode === code);
      return row ? dressingRecord(row, role) : undefined;
    }
    case "sawing": {
      const row = sawing.data?.rows.find((item) => item.id === code);
      return row ? sawingRecord(row, role) : undefined;
    }
    case "lot": {
      const row = lot.data?.rows.find((item) => item.id === code);
      return row ? lotRecord(row, role) : undefined;
    }
    case "booking": {
      const row = booking.data?.rows.find((item) => item.id === code);
      return row ? bookingRecord(row) : undefined;
    }
    case "sale": {
      const row = sale.data?.rows.find((item) => item.id === code);
      return row ? saleRecord(row) : undefined;
    }
    case "slab": {
      const row = slab.data?.rows.find((item) => item.id === code);
      return row ? slabRecord(row) : undefined;
    }
    case "processing": {
      const row = processing.data?.rows.find((item) => item.id === code);
      return row ? processingRecord(row) : undefined;
    }
    default:
      return;
  }
}
