"use client";

import type { ReactNode } from "react";
import { BlockPurchaseDetailsSheet } from "@/components/sheets/block-purchase-details-sheet";
import { DressingDetailsSheet } from "@/components/sheets/dressing-details-sheet";
import { InventoryDetailsSheet } from "@/components/sheets/inventory-details-sheet";
import { ProcessingDetailsSheet } from "@/components/sheets/processing-details-sheet";
import { ReceivingDetailsSheet } from "@/components/sheets/receiving-details-sheet";
import { SaleBookingDetailsSheet } from "@/components/sheets/sale-booking-details-sheet";
import { SalesDetailsSheet } from "@/components/sheets/sales-details-sheet";
import { SawingDetailsSheet } from "@/components/sheets/sawing-details-sheet";
import { SlabDetailsSheet } from "@/components/sheets/slab-details-sheet";
import { type TraceRowKind, useTraceRecordRow } from "@/queries/trace/use-trace-record-row";
import type { TraceNode } from "@/types/trace";

interface TraceRecordDetailsProps {
  extraActions?: ReactNode;
  node: TraceNode;
}

/**
 * The processing entry a processing node opens. A processing entry node is its own entry; a grouped
 * processing node opens one only when the server reports that its slabs belong to a single entry.
 */
function processingEntryCode(node: TraceNode): string | null {
  if (node.kind !== "processing") return null;
  if (node.ref.startsWith("PRC-")) return node.ref;
  return node.detailRecord?.code ?? null;
}

function rowKindOf(node: TraceNode): TraceRowKind {
  switch (node.kind) {
    case "available":
      return "lot";
    case "piece":
    case "dressing":
      return "dressing";
    case "processing":
      return processingEntryCode(node) ? "processing" : "sawing";
    case "slab":
      return "slab";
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

/** The code the module row read addresses: a processing node's entry or its sawing job. */
function rowCodeOf(node: TraceNode): string {
  if (node.kind === "processing") return processingEntryCode(node) ?? node.ref;
  return node.query ?? node.ref;
}

/**
 * Whether a node opens its module's details sheet. Scrap stays on the trace summary: scrap is the
 * end of the flow and has no module sheet in the trace.
 */
export function hasTraceRecordDetails(node: TraceNode): boolean {
  return node.kind !== "scrap";
}

/** The module details sheet a trace node's record opens, with that module's own row and read. */
export function TraceRecordDetails({ extraActions, node }: TraceRecordDetailsProps) {
  const kind = rowKindOf(node);
  const reference = rowCodeOf(node);
  const record = useTraceRecordRow(kind, reference);

  switch (kind) {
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
      return (
        <SawingDetailsSheet
          extraActions={extraActions}
          readOnly
          record={record}
          reference={reference}
        />
      );
    case "processing":
      return (
        <ProcessingDetailsSheet
          extraActions={extraActions}
          readOnly
          record={record}
          reference={reference}
        />
      );
    case "slab":
      return (
        <SlabDetailsSheet
          extraActions={extraActions}
          readOnly
          record={record}
          reference={reference}
        />
      );
    case "lot":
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
