"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { DataAreaError } from "@/components/shared/data-area-error";
import { TraceQuarryBlocksTable } from "@/components/tables/trace-quarry-blocks-table";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ProductionMetrics } from "@/components/workspaces/production/production-metrics";
import { formatTraceMetric } from "@/lib/trace/format";
import { TRACE_MODES } from "@/lib/trace/modes";
import { cn } from "@/lib/utils";
import type { TraceQuarryFlow } from "@/types/trace";
import { errorMessage } from "@/utils/error-message";

const FlowSankey = dynamic(() => import("@/components/trace/flow-sankey"), {
  loading: () => <Skeleton className="h-full w-full" />,
  ssr: false,
});

interface TraceQuarryContentProps {
  error: unknown;
  flow: TraceQuarryFlow | undefined;
  isPending: boolean;
  isPlaceholderData: boolean;
  onRetry: () => void;
}

interface QuarryPanelProps {
  children: ReactNode;
  emptyLabel: string | null;
  title: string;
}

function QuarryPanel({ children, emptyLabel, title }: QuarryPanelProps) {
  if (emptyLabel !== null) {
    return (
      <section className="flex items-center justify-between gap-3 border bg-card px-4 py-3">
        <h2 className="font-heading font-semibold text-base">{title}</h2>
        <p className="min-w-0 truncate text-muted-foreground text-xs">{emptyLabel}</p>
      </section>
    );
  }
  return (
    <section className="flex min-h-0 flex-col gap-3 border bg-card p-4">
      <h2 className="font-heading font-semibold text-lg">{title}</h2>
      <div className="h-96 min-h-0">{children}</div>
    </section>
  );
}

export function TraceQuarryContent({
  error,
  flow,
  isPending,
  isPlaceholderData,
  onRetry,
}: TraceQuarryContentProps) {
  if (error) {
    return (
      <DataAreaError message={errorMessage(error, TRACE_MODES.quarry.error)} onRetry={onRetry} />
    );
  }
  if (isPending && !flow) {
    return (
      <div className="flex flex-col gap-4">
        <ProductionMetrics items={TRACE_MODES.quarry.loadingMetrics} loading />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  if (!flow) return null;

  const slabsDetail = formatTraceMetric({
    label: "Slab volume",
    unit: "sq ft",
    value: flow.metrics.slabsSqft,
  });
  const metrics = [
    { label: "Purchased blocks", unit: null, value: flow.metrics.blocks },
    { label: "Received", unit: "m³", value: flow.metrics.receivedM3 },
    { label: "Slab volume", unit: "m³", value: flow.metrics.slabsM3 },
    { label: "Sold", unit: "sq ft", value: flow.metrics.soldSqft },
  ].map((metric) => ({
    detail: metric.label === "Slab volume" ? slabsDetail : undefined,
    label: metric.label,
    value: formatTraceMetric(metric),
  }));

  const empty = flow.metrics.blocks === 0;

  return (
    <div aria-busy={isPlaceholderData} className="relative flex flex-col gap-6">
      {empty ? (
        <Empty className="border bg-card">
          <EmptyHeader>
            <EmptyTitle>No blocks in this period</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <ProductionMetrics items={metrics} loading={isPlaceholderData} />
          <div
            className={cn(
              "flex flex-col gap-6",
              isPlaceholderData && "pointer-events-none opacity-60"
            )}
          >
            <QuarryPanel
              emptyLabel={flow.flow.nodes.length === 0 ? "No volume in this period" : null}
              title="Flow (m³)"
            >
              <FlowSankey digits={3} label="Flow" panel={flow.flow} unit="m³" />
            </QuarryPanel>
            {flow.blocks && flow.blocks.length > 0 ? (
              <TraceQuarryBlocksTable blocks={flow.blocks} />
            ) : null}
          </div>
        </>
      )}
      {isPlaceholderData ? (
        <div className="absolute top-0 right-0 z-10">
          <Spinner aria-label="Loading quarry flow" className="text-muted-foreground" />
        </div>
      ) : null}
    </div>
  );
}
