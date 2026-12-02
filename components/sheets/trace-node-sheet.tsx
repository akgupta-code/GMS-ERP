"use client";

import { ExternalLinkIcon, WorkflowIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { BackDismissibleSheet } from "@/components/sheets/shared/back-dismissible-sheet";
import { type DetailRow, DetailRows, DetailSection } from "@/components/sheets/shared/detail-view";
import {
  hasTraceRecordDetails,
  TraceRecordDetails,
} from "@/components/sheets/trace-record-details";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TRACE_KIND_APPEARANCE, TRACE_KIND_HREF, traceNodeHref } from "@/constants/trace";
import { asRecordStatus, formatTraceMetric, formatTraceNodeTitle } from "@/lib/trace/format";
import { traceRecordHref } from "@/lib/trace/modes";
import type { TraceNode } from "@/types/trace";

interface TraceCrossLink {
  href: string;
  label: string;
}

/** Starts a trace from this node's record, unless the node is the trace's own focus. */
function traceCrossLink(node: TraceNode | null, focusId: string | null): TraceCrossLink | null {
  if (!node?.record || node.id === focusId) return null;
  return { href: traceRecordHref(node.record), label: "Trace from here" };
}

interface TraceNodeActionsProps {
  crossLink: TraceCrossLink | null;
  href: string;
  target: { href: string; label: string };
}

function TraceNodeActions({ crossLink, href, target }: TraceNodeActionsProps) {
  return (
    <>
      <Button
        className="w-fit"
        nativeButton={false}
        render={<Link href={href} />}
        size="sm"
        variant="outline"
      >
        <ExternalLinkIcon aria-hidden="true" data-icon="inline-start" />
        {target.label}
      </Button>
      {crossLink ? (
        <Button
          className="w-fit"
          nativeButton={false}
          render={<Link href={crossLink.href} />}
          size="sm"
          variant="outline"
        >
          <WorkflowIcon aria-hidden="true" data-icon="inline-start" />
          {crossLink.label}
        </Button>
      ) : null}
    </>
  );
}

interface TraceNodeSummarySheetProps {
  crossLink: TraceCrossLink | null;
  href: string;
  node: TraceNode;
  target: { href: string; label: string };
}

function TraceNodeSummarySheet({ crossLink, href, node, target }: TraceNodeSummarySheetProps) {
  const status = asRecordStatus(node.status);
  const appearance = TRACE_KIND_APPEARANCE[node.kind];
  const rows: DetailRow[] = node.metrics.map((metric) => [metric.label, formatTraceMetric(metric)]);
  return (
    <SheetContent className="erp-mobile-overlay erp-details-sheet">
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
              <TraceNodeActions crossLink={crossLink} href={href} target={target} />
            </div>
          </div>
        </div>
      </div>
    </SheetContent>
  );
}

interface TraceNodeSheetProps {
  focusId: string | null;
  node: TraceNode | null;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function TraceNodeSheet({ focusId, node, onOpenChange, open }: TraceNodeSheetProps) {
  const href = node ? traceNodeHref(node) : "";
  const target = node ? TRACE_KIND_HREF[node.kind] : null;
  const crossLink = traceCrossLink(node, focusId);
  let content: ReactNode = null;
  if (node && target) {
    content = hasTraceRecordDetails(node) ? (
      <TraceRecordDetails
        extraActions={<TraceNodeActions crossLink={crossLink} href={href} target={target} />}
        node={node}
      />
    ) : (
      <TraceNodeSummarySheet crossLink={crossLink} href={href} node={node} target={target} />
    );
  }

  return (
    <BackDismissibleSheet onOpenChange={onOpenChange} open={open}>
      {content}
    </BackDismissibleSheet>
  );
}
