"use client";

import { PencilIcon } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useCallback } from "react";
import { useRole } from "@/components/providers/role-provider";
import { BlockPurchaseDetailsSheet } from "@/components/sheets/block-purchase-details-sheet";
import { DressingDetailsSheet } from "@/components/sheets/dressing-details-sheet";
import { InventoryDetailsSheet } from "@/components/sheets/inventory-details-sheet";
import { ProcessingDetailsSheet } from "@/components/sheets/processing-details-sheet";
import { ReceivingDetailsSheet } from "@/components/sheets/receiving-details-sheet";
import { SaleBookingDetailsSheet } from "@/components/sheets/sale-booking-details-sheet";
import { SalesDetailsSheet } from "@/components/sheets/sales-details-sheet";
import { SawingDetailsSheet } from "@/components/sheets/sawing-details-sheet";
import { SlabDetailsSheet } from "@/components/sheets/slab-details-sheet";
import { Button } from "@/components/ui/button";
import { BOOKINGS_PATH } from "@/constants/erp-navigation";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";
import type { FactorySectionId } from "@/lib/factory/data";
import { type AccessRole, canEditSection } from "@/lib/shell/access";
import { formRoutePathOf } from "@/lib/shell/form-routes";
import { asRecordStatus } from "@/lib/trace/format";
import type { TraceNode } from "@/types/trace";
import { getFormRoutePath } from "@/utils/form-route";

interface TraceRecordDetailsProps {
  extraActions?: ReactNode;
  node: TraceNode;
}

/** The module record kinds a trace node's details sheet can open. */
type TraceRowKind =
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

/** The code the module details sheet reads: a processing node's entry or its sawing job. */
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

/** The section each record kind edits in; a sale and a scrap have no edit here. */
const EDIT_SECTION: Partial<Record<TraceRowKind, FactorySectionId>> = {
  block: "blocks",
  dressing: "pieces",
  lot: "lots",
  processing: "processing",
  receipt: "receiving",
  sawing: "sawing",
  slab: "slabs",
};

/**
 * The route that opens this record's edit, returning to the trace page it came from; null where the
 * record has no edit for this role. Nothing is read here: the route's own read decides the lock and
 * the permission once its page opens. A booking edits while its status is active, which the node
 * already carries.
 */
function editHrefOf(
  kind: TraceRowKind,
  node: TraceNode,
  role: AccessRole,
  reference: string,
  returnPath: string
): string | null {
  if (kind === "booking") {
    const active = node.status === "Booked" || node.status === "Partially dispatched";
    return active
      ? getFormRoutePath(BOOKINGS_PATH, { from: returnPath, id: reference, mode: "edit" })
      : null;
  }
  const section = EDIT_SECTION[kind];
  const routePath = section === undefined ? undefined : formRoutePathOf(section);
  if (section === undefined || routePath === undefined || !canEditSection(role, section)) {
    return null;
  }
  return getFormRoutePath(routePath, { from: returnPath, id: reference, mode: "edit" });
}

/**
 * The footer's Edit record. It navigates in-app, so the module's save and cancel can go back to the
 * trace page the edit came from.
 */
function TraceEditButton({ href }: { href: string }) {
  const navigate = useWorkspaceNavigation();
  const edit = useCallback(() => navigate(href), [href, navigate]);
  return (
    <Button className="w-fit" onClick={edit} size="sm" variant="outline">
      <PencilIcon data-icon="inline-start" />
      Edit record
    </Button>
  );
}

/**
 * The module details sheet a trace node's record opens. It opens from the record's code alone, so
 * it makes the same detail read as the module table's View record, with no table query first. Edit
 * record opens the module's own edit page, and that page returns here when the edit ends.
 */
export function TraceRecordDetails({ extraActions, node }: TraceRecordDetailsProps) {
  const kind = rowKindOf(node);
  const reference = rowCodeOf(node);
  const { role } = useRole();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const editHref = editHrefOf(
    kind,
    node,
    role,
    reference,
    search === "" ? pathname : `${pathname}?${search}`
  );
  const actions = editHref ? (
    <>
      <TraceEditButton href={editHref} />
      {extraActions}
    </>
  ) : (
    extraActions
  );

  switch (kind) {
    case "block":
      return <BlockPurchaseDetailsSheet extraActions={actions} readOnly reference={reference} />;
    case "receipt":
      return <ReceivingDetailsSheet extraActions={actions} readOnly reference={reference} />;
    case "dressing":
      return <DressingDetailsSheet extraActions={actions} readOnly reference={reference} />;
    case "sawing":
      return <SawingDetailsSheet extraActions={actions} readOnly reference={reference} />;
    case "processing":
      return <ProcessingDetailsSheet extraActions={actions} readOnly reference={reference} />;
    case "slab":
      return <SlabDetailsSheet extraActions={actions} readOnly reference={reference} />;
    case "lot":
      return (
        <InventoryDetailsSheet
          extraActions={actions}
          readOnly
          reference={reference}
          status={asRecordStatus(node.status)}
        />
      );
    case "booking":
      return <SaleBookingDetailsSheet extraActions={actions} readOnly reference={reference} />;
    default:
      // The last kind: `rowKindOf` covers every kind above, so a sale is the remaining one.
      return <SalesDetailsSheet extraActions={actions} reference={reference} />;
  }
}
