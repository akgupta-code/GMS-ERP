import { RECORD_STATUS_APPEARANCE } from "@/constants/record-status";
import type { RecordStatus } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal } from "@/lib/factory/factory-operations";
import type { TraceMetric, TraceNode, TraceRecordMode } from "@/types/trace";

const PREFIXED_CODE_PATTERN = /^(LOT|RCV|DRS|SAW|PRC|SCR|BKG|SAL)-(\d+)$/i;

/** A metric's displayed value: decimal places follow the unit, a percentage sits against its figure, exact text stays as it is. */
export function formatTraceMetric(metric: TraceMetric): string {
  if (typeof metric.value === "string") {
    return metric.unit === null || metric.unit === ""
      ? metric.value
      : `${metric.value} ${metric.unit}`;
  }
  if (metric.unit === "%") {
    return `${decimal(metric.value, 1)}%`;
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

/**
 * A record code as the trace shows it: a block or slab uses the factory's `#` form; the other kinds
 * keep their `PREFIX-n` form in capitals, so a typed `rcv-12` reads `RCV-12`.
 */
export function formatTraceCode(kind: TraceRecordMode, code: string): string {
  if (kind === "block" || kind === "slab") return formatFactoryCode(code);
  return PREFIXED_CODE_PATTERN.test(code) ? code.toUpperCase() : code;
}

/** The shared status badge only accepts the record vocabulary; anything else is dropped. */
export function asRecordStatus(value: string | null): RecordStatus | undefined {
  return value !== null && value in RECORD_STATUS_APPEARANCE ? (value as RecordStatus) : undefined;
}
