"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { DataAreaError } from "@/components/shared/data-area-error";
import { TraceBlockTable } from "@/components/tables/trace-block-table";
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
      <div className="h-80 min-h-0">{children}</div>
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
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (!flow) return null;

  const metrics = [
    { label: "Blocks", unit: null, value: flow.metrics.blocks },
    { label: "Received", unit: "m³", value: flow.metrics.receivedM3 },
    { label: "Sawn", unit: "sq ft", value: flow.metrics.sawnSqft },
    { label: "Sold", unit: "sq ft", value: flow.metrics.soldSqft },
  ].map((metric) => ({ label: metric.label, value: formatTraceMetric(metric) }));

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
              "grid items-start gap-4 md:grid-cols-2",
              isPlaceholderData && "pointer-events-none opacity-60"
            )}
          >
            <QuarryPanel
              emptyLabel={flow.volume.nodes.length === 0 ? "No volume in this period" : null}
              title="Volume (m³)"
            >
              <FlowSankey digits={3} label="Volume" panel={flow.volume} unit="m³" />
            </QuarryPanel>
            <QuarryPanel
              emptyLabel={flow.area.nodes.length === 0 ? "No sawn area in this period" : null}
              title="Area (sq ft)"
            >
              <FlowSankey digits={2} label="Area" panel={flow.area} unit="sq ft" />
            </QuarryPanel>
          </div>
          <div className={cn(isPlaceholderData && "pointer-events-none opacity-60")}>
            <TraceBlockTable blocks={flow.blocks} />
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
