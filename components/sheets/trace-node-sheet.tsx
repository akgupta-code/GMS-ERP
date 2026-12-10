"use client";

import { ExternalLinkIcon, WorkflowIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useRole } from "@/components/providers/role-provider";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import {
  BackDismissibleSheet,
  BackDismissibleSheetContent,
} from "@/components/sheets/shared/back-dismissible-sheet";
import { type DetailRow, DetailRows, DetailSection } from "@/components/sheets/shared/detail-view";
import {
  hasTraceRecordDetails,
  TraceRecordDetails,
} from "@/components/sheets/trace-record-details";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TRACE_KIND_APPEARANCE, TRACE_SCRAP_LINK } from "@/constants/trace";
import { asRecordStatus, formatTraceMetric, formatTraceNodeTitle } from "@/lib/trace/format";
import { traceRecordHref } from "@/lib/trace/modes";
import type { TraceNode, TraceNodeRecord } from "@/types/trace";
import { formatDisplayDate } from "@/utils/format-date";

interface TraceCrossLink {
  href: string;
  label: string;
}

/** The block count a receipt node carries in its metrics; 0 when the node reports none. */
function receiptBlockCount(node: TraceNode): number {
  const blocks = node.metrics.find((metric) => metric.label === "Blocks");
  return blocks ? Number(blocks.value) : 0;
}

/**
 * The record a node's "Trace from here" starts from, or null where a trace from the node would not
 * change the graph. An available node starts from its lot, not from its one slab. A processing node
 * starts from its entry only when all its slabs belong to that one entry.
 */
function traceFromRecord(node: TraceNode): TraceNodeRecord | null {
  switch (node.kind) {
    case "available":
      return node.query === null ? null : { code: node.query, kind: "lot" };
    case "block":
    case "lot":
    case "booking":
    case "sale":
      return node.record;
    case "processing":
      return node.detailRecord ?? null;
    case "receipt":
      return receiptBlockCount(node) > 1 ? node.record : null;
    default:
      return null;
  }
}

/** Starts a trace from a record, unless the node is the trace's own focus. */
function traceCrossLink(
  node: TraceNode,
  focusId: string | null,
  record: TraceNodeRecord | null
): TraceCrossLink | null {
  if (!record || node.id === focusId) return null;
  return { href: traceRecordHref(record), label: "Trace from here" };
}

function TraceCrossLinkButton({ link }: { link: TraceCrossLink }) {
  return (
    <Button
      className="w-fit"
      nativeButton={false}
      render={<Link href={link.href} />}
      size="sm"
      variant="outline"
    >
      <WorkflowIcon aria-hidden="true" data-icon="inline-start" />
      {link.label}
    </Button>
  );
}

interface TraceNodeSummarySheetProps {
  crossLink: TraceCrossLink | null;
  node: TraceNode;
}

function TraceNodeSummarySheet({ crossLink, node }: TraceNodeSummarySheetProps) {
  const status = asRecordStatus(node.status);
  const appearance = TRACE_KIND_APPEARANCE[node.kind];
  const dateRows: DetailRow[] = node.date ? [["Date", formatDisplayDate(node.date)]] : [];
  const rows: DetailRow[] = [
    ...dateRows,
    ...node.metrics.map((metric): DetailRow => [metric.label, formatTraceMetric(metric)]),
  ];
  return (
    <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
      <SheetHeader>
        <SheetTitle>Trace node</SheetTitle>
      </SheetHeader>
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <div className="erp-record-details flex flex-col gap-6">
          <div className="erp-record-details-body flex flex-col gap-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <appearance.icon aria-hidden="true" className="size-3.5" />
                  {appearance.label}
                </p>
                <h3 className="mt-1 break-all font-heading font-medium text-xl tracking-tight">
                  {formatTraceNodeTitle(node)}
                </h3>
                {node.subtitle ? (
                  <p className="mt-1 break-words text-muted-foreground">{node.subtitle}</p>
                ) : null}
              </div>
              {status ? <RecordStatusBadge status={status} /> : null}
            </div>
            <Separator />
            {rows.length > 0 ? (
              <DetailSection title="Details">
                <DetailRows rows={rows} />
              </DetailSection>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                className="w-fit"
                nativeButton={false}
                render={<Link href={TRACE_SCRAP_LINK.href} />}
                size="sm"
                variant="outline"
              >
                <ExternalLinkIcon aria-hidden="true" data-icon="inline-start" />
                {TRACE_SCRAP_LINK.label}
              </Button>
              {crossLink ? <TraceCrossLinkButton link={crossLink} /> : null}
            </div>
          </div>
        </div>
      </div>
    </BackDismissibleSheetContent>
  );
}

interface TraceNodeSheetProps {
  focusId: string | null;
  node: TraceNode | null;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function TraceNodeSheet({ focusId, node, onOpenChange, open }: TraceNodeSheetProps) {
  const { role } = useRole();
  let content: ReactNode = null;
  if (node) {
    if (hasTraceRecordDetails(node)) {
      const crossLink =
        role === "admin" ? traceCrossLink(node, focusId, traceFromRecord(node)) : null;
      content = (
        <TraceRecordDetails
          extraActions={crossLink ? <TraceCrossLinkButton link={crossLink} /> : null}
          node={node}
        />
      );
    } else {
      const crossLink = role === "admin" ? traceCrossLink(node, focusId, node.record) : null;
      content = <TraceNodeSummarySheet crossLink={crossLink} node={node} />;
    }
  }

  return (
    <BackDismissibleSheet onOpenChange={onOpenChange} open={open}>
      {content}
    </BackDismissibleSheet>
  );
}
