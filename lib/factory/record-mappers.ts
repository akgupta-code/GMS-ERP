import { PROCESSING_STAGES, type ProcessingStage } from "@/constants/consumables";
import { blockPurchasePreview } from "@/lib/factory/block-purchase-detail-view";
import type { FactoryRecord, RecordStatus } from "@/lib/factory/data";
import { dressingPreview } from "@/lib/factory/dressing-detail-view";
import { formatFactoryCode, formatFactoryCodeList } from "@/lib/factory/factory-codes";
import {
  decimal,
  formatQuotedPrice,
  numberValue,
  receivedDimensionsText,
  receivedVolumeText,
} from "@/lib/factory/factory-operations";
import { lotPreview } from "@/lib/factory/lot-detail-view";
import { processingPreview } from "@/lib/factory/processing-detail-view";
import { receiptPreview } from "@/lib/factory/receipt-detail-view";
import { saleBookingPreview } from "@/lib/factory/sale-booking-detail-view";
import { salePreview } from "@/lib/factory/sale-detail-view";
import { sawingPreview } from "@/lib/factory/sawing-detail-view";
import { slabPreview } from "@/lib/factory/slab-detail-view";
import { type AccessRole, canDeleteRecord, canEditSection } from "@/lib/shell/access";
import type { BlockPurchaseTableRow } from "@/types/block-purchases";
import type { DressingTableRow } from "@/types/dressing";
import type { LotTableRow } from "@/types/lots";
import type { ProcessingTableRow } from "@/types/processing";
import type { ReceiptTableRow } from "@/types/receipt";
import type { RecordRowData, RecordRowMobileSummary } from "@/types/record-rows";
import type { SaleBookingTableRow } from "@/types/sale-bookings";
import type { SaleTableRow } from "@/types/sales";
import type { SawingTableRow } from "@/types/sawing";
import type { SlabTableRow } from "@/types/slabs";
import { formatAmount } from "@/utils/format-money";

export interface BlockPurchaseRecord extends FactoryRecord {
  /** The server-computed cells this row renders, including its purchase grouping. */
  row: BlockPurchaseTableRow;
}

export interface SawingRecord extends FactoryRecord {
  /** The server-computed cells this row renders. */
  row: SawingTableRow;
}

export interface SaleBookingRecord extends FactoryRecord {
  /** The server-computed cells this row renders. */
  row: SaleBookingTableRow;
}

export interface SlabRecord extends FactoryRecord {
  /** The server-computed cells this row renders. */
  row: SlabTableRow;
}

export interface ProcessingRecord extends FactoryRecord {
  /** The server-computed cells this row renders, including its block grouping key. */
  row: ProcessingTableRow;
}

/**
 * The phone list's summary line: the newest receipt's measurements, as `getReceivedBlockLine`
 * printed them. A block no receipt holds reads `Not measured`.
 */
function blockReceivedSummaryText(row: BlockPurchaseTableRow): string {
  if (!row.received) return "Not measured";
  const line = { id: row.blockCode, values: row.received };
  return `${receivedDimensionsText(line)} · ${receivedVolumeText(line)}`;
}

export function blockPurchaseRecord(
  row: BlockPurchaseTableRow,
  role: AccessRole
): BlockPurchaseRecord {
  const values = {
    billedQuantity: row.billedQuantity ?? "",
    colour: row.colourName,
    marked: row.marked,
    ...(row.price === null ? {} : { price: row.price }),
    quarry: row.quarryName,
    unit: row.unit,
  };
  const meta =
    role === "admin"
      ? `${formatAmount(numberValue(values, "price"))}${values.unit === "CBM" ? " / m³" : " lump sum"}`
      : undefined;
  const summary: RecordRowMobileSummary = {
    kind: "text",
    ...(meta === undefined ? {} : { meta }),
    text: blockReceivedSummaryText(row),
  };
  return {
    date: row.marked,
    id: row.blockCode,
    material: row.colourName,
    operation: {
      id: row.blockCode,
      lines: [],
      purchaseId: `PUR-${row.purchaseNumber}`,
      selectedIds: [],
      values,
    },
    party: row.quarryName,
    quantity:
      row.unit === "CBM" && row.billedQuantity !== null
        ? decimal(Number(row.billedQuantity), 3)
        : "—",
    related: row.unit,
    row,
    rowData: {
      capabilities: {
        canDelete: canDeleteRecord(role) && row.canDelete,
        canEdit: canEditSection(role, "blocks"),
      },
      detailPreview: blockPurchasePreview(row),
      summary,
      target: { id: row.purchaseId, version: row.version },
    },
    status: row.status as RecordStatus,
  };
}

/** `getReceivingVolumeText`: the summed volume, or the pending marker while a block is unmeasured. */
export function receiptVolumeText(row: ReceiptTableRow): string {
  if (row.volume === null) {
    return "Pending measurement";
  }
  const suffix = row.legacyDimensions ? " · Includes legacy dimensions" : "";
  return `${decimal(Number(row.volume), 3)} m³${suffix}`;
}

/** The phone list's summary line: the block codes and the receipt's actual volume. */
function receiptSummary(row: ReceiptTableRow): RecordRowMobileSummary {
  return {
    kind: "text",
    text: `${formatFactoryCodeList(row.blockCodes.join(", "))} · Actual ${receiptVolumeText(row)}`,
  };
}

export function receiptRecord(row: ReceiptTableRow, role: AccessRole): FactoryRecord {
  return {
    date: row.receivedAt.slice(0, 10),
    id: row.id,
    material: row.material,
    operation: {
      id: row.id,
      lines: row.lines.map((line) => ({
        id: line.blockCode,
        values: { height: line.height, length: line.length, width: line.width },
      })),
      selectedIds: row.blockCodes,
      values: { received: row.receivedAt },
    },
    party: row.carrierName,
    quantity: String(row.blockCodes.length),
    related: row.quarryName,
    rowData: {
      capabilities: {
        canDelete: canDeleteRecord(role) && row.canDelete,
        canEdit: canEditSection(role, "receiving"),
      },
      detailPreview: receiptPreview(row),
      summary: receiptSummary(row),
      target: { id: row.receiptId, version: row.version },
    },
  };
}

export function dressingRecord(row: DressingTableRow, role: AccessRole): FactoryRecord {
  return {
    date: row.dressedAt.slice(0, 10),
    id: row.dressingCode,
    material: row.colour,
    operation: {
      id: row.dressingCode,
      lines: [],
      selectedIds: [],
      values: { block: row.inputCode, dressed: row.dressedAt },
    },
    party: row.inputCode,
    quantity: String(row.outputCount),
    related: row.machines,
    rowData: {
      capabilities: { canDelete: canDeleteRecord(role) && row.canDelete },
      detailPreview: dressingPreview(row),
      target: { id: row.dressingId, version: row.version },
    },
  };
}

export function sawingRecord(row: SawingTableRow, role: AccessRole): SawingRecord {
  return {
    date: row.sawedIn.slice(0, 10),
    id: row.id,
    material: row.colourName,
    operation: {
      id: row.id,
      lines: [],
      selectedIds: [],
      values: { in: row.sawedIn, piece: row.pieceCode },
    },
    party: row.machineName,
    quantity: String(row.slabCount),
    related: row.pieceCode,
    row,
    rowData: {
      capabilities: { canDelete: canDeleteRecord(role) && row.canDelete },
      detailPreview: sawingPreview(row),
      target: { id: row.sawingId, version: row.version },
    },
  };
}

export function lotRecord(row: LotTableRow, role: AccessRole): FactoryRecord {
  return {
    date: row.stockedAt.slice(0, 10),
    id: row.id,
    material: row.material,
    notes: row.notes,
    operation: {
      id: row.id,
      lines: [],
      selectedIds: row.slabCodes,
      values: {
        lotName: row.name,
        ...(row.quotedPrice === null ? {} : { quotedPrice: row.quotedPrice }),
        stocked: row.stockedAt,
      },
    },
    party: "",
    quantity: String(row.slabCodes.length),
    related: row.slabCodes.join(", "),
    rowData: {
      capabilities: {
        canDelete: row.canDelete,
        canEdit: true,
        canMoveSlabs: canEditSection(role, "lots"),
        canStartMeasurement: row.status === "Available",
      },
      detailPreview: lotPreview(row),
      summary: {
        area: decimal(Number(row.cumulativeArea)),
        available: String(row.availableSlabs),
        kind: "lot",
        quotedPrice: formatQuotedPrice(row.quotedPrice ?? undefined),
        reserved: String(row.reservedSlabs),
        total: String(row.totalSlabs),
      },
      target: { id: row.lotId, version: row.version },
    },
    status: row.status,
  };
}

export function bookingRecord(row: SaleBookingTableRow): SaleBookingRecord {
  return {
    date: row.bookedOn,
    id: row.id,
    material: row.material,
    party: row.customerName,
    quantity: String(row.quantity),
    related: row.lots
      .map((lot) => `${formatFactoryCode(lot.code)}${lot.name ? ` · ${lot.name}` : ""}`)
      .join(", "),
    row,
    rowData: {
      capabilities: {
        canDelete: row.canDelete,
        canEdit: row.canEdit,
        pendingDispatch: row.pendingDispatch,
      },
      detailPreview: saleBookingPreview(row),
      dispatch: {
        canDispatch: row.canDispatch,
        label: row.dispatchLabel,
        visible: row.status !== "Cancelled" && row.status !== "Dispatched",
      },
      summary: {
        dispatched: String(row.dispatchedSlabs),
        kind: "booking",
        readiness: null,
        remaining: String(row.remainingSlabs),
        remainingArea: decimal(Number(row.remainingBilledSqft)),
      },
      target: { id: row.bookingId, version: row.revision },
    },
    status: row.status as RecordStatus,
  };
}

function saleRowData(row: SaleTableRow): RecordRowData {
  return {
    capabilities: { canEdit: false },
    detailPreview: salePreview(row),
  };
}

export function saleRecord(row: SaleTableRow): FactoryRecord {
  return {
    date: row.soldOn,
    id: row.id,
    material: row.material,
    operation: {
      id: row.id,
      lines: [],
      selectedIds: [],
      values: { booking: row.bookingCode, sold: row.soldOn },
    },
    party: row.party,
    quantity: String(row.itemCount),
    related: row.lotCodes.join(", "),
    rowData: saleRowData(row),
    status: "Sold",
  };
}

export function slabRecord(row: SlabTableRow): SlabRecord {
  return {
    date: row.createdOn,
    id: row.id,
    material: row.colourName,
    operation: {
      id: row.id,
      lines: [],
      selectedIds: [],
      values: {
        ...(row.cost === null ? {} : { cost: row.cost }),
        dimensionUnit: "in",
        length: row.length,
        piece: row.pieceCode,
        quarry: row.quarryName,
        stage: row.stage,
        width: row.height,
        ...(row.lotCode === null ? {} : { lot: row.lotCode }),
      },
    },
    // An allocation stamps a lot's members with the lot's (empty) party; the rest stay output.
    party: row.lotCode === null ? "Sawing output" : "",
    quantity: "1",
    related: row.jobCode,
    row,
    // The phone list paints `Reserved` from the server row's own held flag, as the registry does.
    // The sheet's first paint comes from this row too; it never enters the query cache.
    rowData: { capabilities: { reserved: row.reserved }, detailPreview: slabPreview(row) },
    status: row.status as RecordStatus,
  };
}

export function processingRecord(row: ProcessingTableRow): ProcessingRecord {
  return {
    date: row.startedAt.slice(0, 10),
    id: row.id,
    material: row.colourName,
    operation: {
      id: row.id,
      lines: [],
      selectedIds: row.selectedCodes,
      values: { machine: row.machineName, stage: row.stage, started: row.startedAt },
    },
    party: row.stage,
    quantity: String(row.selectedCodes.length),
    related: row.selectedCodes.join(", "),
    row,
    // What the row's actions, phone-list line and details sheet read: a processing entry is
    // editable by both roles and its context line is the stage, so neither needs the provider's
    // record set. The preview belongs to this entry, whichever block group paints the row.
    rowData: {
      capabilities: { canDelete: row.canDelete, canEdit: true },
      detailPreview: processingPreview(row),
      summary: {
        kind: "text",
        text: row.stage
          ? `Stage ${PROCESSING_STAGES.indexOf(row.stage as ProcessingStage) + 1} of ${PROCESSING_STAGES.length} · ${row.stage}`
          : "",
      },
      target: { id: row.processingId, version: row.version },
    },
  };
}
