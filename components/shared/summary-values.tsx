import { DetailValue } from "@/components/sheets/shared/detail-view";
import { cn } from "@/lib/utils";

interface SummaryValuesProps {
  prominent?: string;
  /** An `undefined` value is still waiting for its read and paints the shared pending bar. */
  rows: readonly (readonly [string, string | undefined, ...unknown[]])[];
}

export function SummaryValues({ prominent, rows }: SummaryValuesProps) {
  return (
    <dl className="erp-summary-values mt-1 flex min-w-0 flex-col divide-y divide-border text-xs">
      {rows.map(([label, value]) => (
        <div className="flex items-baseline justify-between gap-4 py-2.5" key={label}>
          <dt
            className={cn("min-w-0", label === prominent ? "font-medium" : "text-muted-foreground")}
          >
            {label}
          </dt>
          <dd
            className={cn(
              "wrap-break-word min-w-0 text-right tabular-nums",
              label === prominent ? "font-semibold text-lg" : "font-medium"
            )}
          >
            <DetailValue pending={value === undefined}>{value || "—"}</DetailValue>
          </dd>
        </div>
      ))}
    </dl>
  );
}
