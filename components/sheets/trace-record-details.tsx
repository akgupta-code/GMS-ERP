"use client";

import type { ReactNode } from "react";
import { BlockPurchaseDetailsSheet } from "@/components/sheets/block-purchase-details-sheet";
import { DressingDetailsSheet } from "@/components/sheets/dressing-details-sheet";
import { InventoryDetailsSheet } from "@/components/sheets/inventory-details-sheet";
import { ReceivingDetailsSheet } from "@/components/sheets/receiving-details-sheet";
import { SaleBookingDetailsSheet } from "@/components/sheets/sale-booking-details-sheet";
import { SalesDetailsSheet } from "@/components/sheets/sales-details-sheet";
import { SawingDetailsSheet } from "@/components/sheets/sawing-details-sheet";
import { type TraceRowKind, useTraceRecordRow } from "@/queries/trace/use-trace-record-row";
import type { TraceNode } from "@/types/trace";

interface TraceRecordDetailsProps {
  extraActions?: ReactNode;
  node: TraceNode;
}

function rowKindOf(node: TraceNode): TraceRowKind {
  switch (node.kind) {
    case "available":
      return "lot";
    case "piece":
    case "dressing":
      return "dressing";
    case "processing":
      return "sawing";
    case "scrap":
      return "lot";
    case "block":
    case "receipt":
    case "sawing":
    case "lot":
    case "booking":
    case "sale":
      return node.kind;
    default:
      return "lot";
  }
}

/**
 * Whether a node opens its module's details sheet. A processing entry and a slab are records whose
 * sheets need the module's own workspace rows, so their panel is the trace summary instead; a
 * processing group keeps the sawing job it groups under.
 */
export function hasTraceRecordDetails(node: TraceNode): boolean {
  if (node.kind === "slab" || node.kind === "scrap") return false;
  if (node.kind === "processing") return node.ref.startsWith("SAW-");
  return true;
}

/** The module details sheet a trace node's record opens, with that module's own row and read. */
export function TraceRecordDetails({ extraActions, node }: TraceRecordDetailsProps) {
  const reference = node.kind === "processing" ? node.ref : (node.query ?? node.ref);
  const record = useTraceRecordRow(rowKindOf(node), reference);

  switch (node.kind) {
    case "block":
      return (
        <BlockPurchaseDetailsSheet
          extraActions={extraActions}
          readOnly
          record={record}
          reference={reference}
        />
      );
    case "receipt":
      return (
        <ReceivingDetailsSheet
          extraActions={extraActions}
          readOnly
          record={record}
          reference={reference}
        />
      );
    case "piece":
    case "dressing":
      return (
        <DressingDetailsSheet
          extraActions={extraActions}
          readOnly
          record={record}
          reference={reference}
        />
      );
    case "sawing":
    case "processing":
      return (
        <SawingDetailsSheet
          extraActions={extraActions}
          readOnly
          record={record}
          reference={reference}
        />
      );
    case "lot":
    case "available":
      return (
        <InventoryDetailsSheet
          extraActions={extraActions}
          readOnly
          record={record}
          reference={reference}
        />
      );
    case "booking":
      return (
        <SaleBookingDetailsSheet
          extraActions={extraActions}
          readOnly
          record={record}
          reference={reference}
        />
      );
    case "sale":
      return (
        <SalesDetailsSheet extraActions={extraActions} record={record} reference={reference} />
      );
    default:
      return null;
  }
}
