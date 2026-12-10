"use client";

import { Handle, type NodeProps, Position, useReactFlow } from "@xyflow/react";
import { type FocusEvent, useCallback } from "react";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { TRACE_KIND_APPEARANCE } from "@/constants/trace";
import { asRecordStatus, formatTraceMetric, formatTraceNodeTitle } from "@/lib/trace/format";
import { hiddenMetricCount, TRACE_METRIC_ROWS, type TraceFlowNode } from "@/lib/trace/layout";
import { cn } from "@/lib/utils";
import { formatDisplayDate } from "@/utils/format-date";

/** The card's frame: a selected node rings, the focus is tinted, and any other node hovers. */
function frameClass(selected: boolean, focused: boolean): string {
  if (selected) return "border-primary ring-2 ring-primary/30";
  if (focused) return "border-primary bg-primary/5 ring-1 ring-primary/40";
  return "border-border hover:border-primary/60";
}

const PAN_DURATION_MS = 200;

export function TraceNode({ data, selected }: NodeProps<TraceFlowNode>) {
  const { centre, direction, focused, node } = data;
  const { getZoom, setCenter } = useReactFlow();
  const horizontal = direction === "LR";
  const status = asRecordStatus(node.status);
  const title = formatTraceNodeTitle(node);
  const { icon: Icon, label } = TRACE_KIND_APPEARANCE[node.kind];
  const showKindLabel = label !== title;
  const hidden = hiddenMetricCount(node, direction);
  const date = node.date ? formatDisplayDate(node.date) : null;

  // Keyboard focus pans the graph to the card, so a tabbed-to card stays on screen. A pointer
  // press also focuses the card, and it must not move the graph under the pointer.
  const focusPan = useCallback(
    (event: FocusEvent<HTMLButtonElement>) => {
      if (!event.currentTarget.matches(":focus-visible")) return;
      setCenter(centre.x, centre.y, { duration: PAN_DURATION_MS, zoom: getZoom() }).catch(
        () => undefined
      );
    },
    [centre.x, centre.y, getZoom, setCenter]
  );

  return (
    <div className="relative h-full w-full">
      <Handle
        className="trace-node-handle"
        position={horizontal ? Position.Left : Position.Top}
        type="target"
      />
      <button
        aria-label={showKindLabel ? `${label} ${title}` : title}
        className={cn(
          "trace-node flex h-full w-full cursor-pointer flex-col gap-1 border bg-card px-3 py-2.5 text-left text-xs shadow-sm transition-colors",
          frameClass(selected, focused)
        )}
        onFocus={focusPan}
        type="button"
      >
        <span className="flex min-w-0 items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            {showKindLabel ? (
              <span className="truncate" title={label}>
                {label}
              </span>
            ) : null}
          </span>
          {status ? (
            <span className="shrink-0">
              <RecordStatusBadge status={status} />
            </span>
          ) : null}
        </span>
        <span className="truncate font-medium text-foreground" title={title}>
          {title}
        </span>
        {node.subtitle ? (
          <span className="truncate text-muted-foreground" title={node.subtitle}>
            {node.subtitle}
          </span>
        ) : null}
        {date ? <span className="truncate text-muted-foreground">{date}</span> : null}
        {node.metrics.length > 0 ? (
          <span className="mt-1 flex flex-col gap-0.5">
            {node.metrics.slice(0, TRACE_METRIC_ROWS[direction]).map((metric) => (
              <span className="flex items-baseline justify-between gap-3" key={metric.label}>
                <span className="truncate text-muted-foreground" title={metric.label}>
                  {metric.label}
                </span>
                <span className="shrink-0 tabular-nums">{formatTraceMetric(metric)}</span>
              </span>
            ))}
            {hidden > 0 ? (
              <span className="text-right text-muted-foreground tabular-nums">+{hidden}</span>
            ) : null}
          </span>
        ) : null}
      </button>
      <Handle
        className="trace-node-handle"
        position={horizontal ? Position.Right : Position.Bottom}
        type="source"
      />
    </div>
  );
}
