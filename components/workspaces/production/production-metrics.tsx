import { MetricValueSkeleton } from "@/components/shared/metric-value-skeleton";

interface ProductionMetricsProps {
  items: { detail?: string; label: string; value: string }[];
  loading?: boolean;
}

export function ProductionMetrics({ items, loading = false }: ProductionMetricsProps) {
  return (
    <dl className="grid grid-cols-2 gap-px border bg-border lg:grid-cols-4">
      {items.map((item) => (
        <div className="min-w-0 bg-card p-4" key={item.label}>
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="wrap-break-word mt-1 font-semibold text-2xl tabular-nums">
            {loading ? <MetricValueSkeleton className="mt-0" /> : item.value}
          </dd>
          {Boolean(item.detail) && <dd className="mt-1 text-muted-foreground">{item.detail}</dd>}
        </div>
      ))}
    </dl>
  );
}
