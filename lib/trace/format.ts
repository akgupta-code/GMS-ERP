import { RECORD_STATUS_APPEARANCE } from "@/constants/record-status";
import type { RecordStatus } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal } from "@/lib/factory/factory-operations";
import type { TraceMetric, TraceNode } from "@/types/trace";

/** A metric's displayed value: decimal places follow the unit, exact text stays as it is. */
export function formatTraceMetric(metric: TraceMetric): string {
  if (typeof metric.value === "string") {
    return metric.unit === null || metric.unit === ""
      ? metric.value
      : `${metric.value} ${metric.unit}`;
  }
  let digits = 0;
  if (metric.unit === "sq ft") {
    digits = 2;
  } else if (metric.unit === "m³") {
    digits = 3;
  }
  return metric.unit === null || metric.unit === ""
    ? decimal(metric.value, digits)
    : `${decimal(metric.value, digits)} ${metric.unit}`;
}
/** A node's title: block, piece and slab codes get the user-facing `#` form, references stay as stored. */
export function formatTraceNodeTitle(node: TraceNode): string {
  return node.kind === "block" || node.kind === "piece" || node.kind === "slab"
    ? formatFactoryCode(node.title)
    : node.title;
}

/** The shared status badge only accepts the record vocabulary; anything else is dropped. */
export function asRecordStatus(value: string | null): RecordStatus | undefined {
  return value !== null && value in RECORD_STATUS_APPEARANCE ? (value as RecordStatus) : undefined;
}
