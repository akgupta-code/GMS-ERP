"use client";

import { ExternalLinkIcon, WorkflowIcon } from "lucide-react";
import Link from "next/link";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { BackDismissibleSheet } from "@/components/sheets/shared/back-dismissible-sheet";
import { type DetailRow, DetailRows, DetailSection } from "@/components/sheets/shared/detail-view";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TRACE_PATH } from "@/constants/erp-navigation";
import { TRACE_KIND_APPEARANCE, TRACE_KIND_HREF, traceNodeHref } from "@/constants/trace";
import { asRecordStatus, formatTraceMetric, formatTraceNodeTitle } from "@/lib/trace/format";
import type { TraceNode } from "@/types/trace";

interface TraceCrossLink {
  href: string;
  label: string;
}

function traceCrossLink(node: TraceNode | null, rootId: string | null): TraceCrossLink | null {
  if (!node || node.id === rootId) return null;
  if (node.kind === "lot") {
    return { href: `${TRACE_PATH}?lot=${encodeURIComponent(node.ref)}`, label: "Trace lot" };
  }
  if (node.kind === "block") {
    return { href: `${TRACE_PATH}?block=${encodeURIComponent(node.ref)}`, label: "Trace block" };
  }
  return null;
}

interface TraceNodeSheetProps {
  node: TraceNode | null;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  rootId: string | null;
}

export function TraceNodeSheet({ node, onOpenChange, open, rootId }: TraceNodeSheetProps) {
  const status = node ? asRecordStatus(node.status) : undefined;
  const appearance = node ? TRACE_KIND_APPEARANCE[node.kind] : null;
  const href = node ? traceNodeHref(node) : "";
  const target = node ? TRACE_KIND_HREF[node.kind] : null;
  const crossLink = traceCrossLink(node, rootId);
  const rows: DetailRow[] = node
    ? node.metrics.map((metric) => [metric.label, formatTraceMetric(metric)])
    : [];

  return (
    <BackDismissibleSheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="erp-mobile-overlay erp-details-sheet">
        <SheetHeader>
          <SheetTitle>Trace node</SheetTitle>
        </SheetHeader>
        {node && appearance && target ? (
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
                    render={<Link href={href} />}
                    size="sm"
                    variant="outline"
                  >
                    <ExternalLinkIcon data-icon="inline-start" />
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
                      <WorkflowIcon data-icon="inline-start" />
                      {crossLink.label}
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </BackDismissibleSheet>
  );
}
