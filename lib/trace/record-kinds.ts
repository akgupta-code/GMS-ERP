import type { TraceRecordMode } from "@/types/trace";

/** Every record a trace can start from. The toggle lists only block and lot of these. */
export const TRACE_RECORD_KINDS = [
  "block",
  "lot",
  "receipt",
  "dressing",
  "sawing",
  "processing",
  "slab",
  "scrap",
  "booking",
  "sale",
] as const satisfies readonly TraceRecordMode[];

/** How many views a stage chain remembers for its clear; older ones are dropped. */
export const TRACE_TRAIL_LIMIT = 20;

/** The stage records entered from rows and panels: each has its own URL param and no picker. */
export const TRACE_STAGE_KINDS = [
  "receipt",
  "dressing",
  "sawing",
  "processing",
  "slab",
  "scrap",
  "booking",
  "sale",
] as const satisfies readonly TraceRecordMode[];
