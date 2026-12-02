import { ProductionMetrics } from "@/components/workspaces/production/production-metrics";
import { formatTraceMetric } from "@/lib/trace/format";
import { recordModeConfig } from "@/lib/trace/modes";
import type { TraceGraph, TraceRecordMode } from "@/types/trace";

interface TraceMetricsStripProps {
  data: TraceGraph | undefined;
  hasCode: boolean;
  isPending: boolean;
  isPlaceholderData: boolean;
  mode: TraceRecordMode;
}

export function TraceMetricsStrip({
  data,
  hasCode,
  isPending,
  isPlaceholderData,
  mode,
}: TraceMetricsStripProps) {
  if (!hasCode) return null;
  if (data && !isPlaceholderData) {
    const metrics = data.root.metrics.map((metric) => ({
      label: metric.label,
      value: formatTraceMetric(metric),
    }));
    return <ProductionMetrics items={metrics} />;
  }
  if (isPending || isPlaceholderData) {
    return <ProductionMetrics items={recordModeConfig(mode).loadingMetrics} loading />;
  }
  return null;
}
