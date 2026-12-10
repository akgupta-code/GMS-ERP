import { z } from "zod";
import { TRACE_RECORD_KINDS } from "@/lib/trace/record-kinds";
import type { TraceGraph, TraceNodeKind } from "@/types/trace";

const NODE_KINDS = [
  "block",
  "receipt",
  "dressing",
  "piece",
  "sawing",
  "processing",
  "slab",
  "lot",
  "scrap",
  "booking",
  "sale",
  "available",
] as const satisfies readonly TraceNodeKind[];

const metricSchema = z.object({
  label: z.string(),
  unit: z.string().nullable(),
  value: z.union([z.number(), z.string()]),
});

const recordSchema = z.object({
  code: z.string().min(1),
  kind: z.enum(TRACE_RECORD_KINDS),
});

const nodeSchema = z.object({
  date: z.string().nullable().optional(),
  detailRecord: recordSchema.nullable().optional(),
  id: z.string().min(1),
  kind: z.enum(NODE_KINDS),
  metrics: z.array(metricSchema),
  query: z.string().nullable(),
  record: recordSchema.nullable(),
  ref: z.string(),
  status: z.string().nullable(),
  subtitle: z.string(),
  title: z.string(),
});

const edgeSchema = z.object({
  label: z.string(),
  source: z.string().min(1),
  target: z.string().min(1),
});

/** The database's graph body, validated before the route hands it to the page. */
export const traceGraphSchema: z.ZodType<TraceGraph> = z.object({
  edges: z.array(edgeSchema),
  focus: z.string().min(1),
  nodes: z.array(nodeSchema),
  root: nodeSchema,
});

export const traceBlockOptionSchema = z.object({
  block_code: z.string(),
  colour: z.string(),
  purchase_number: z.number().int().positive(),
  quarry: z.string(),
  total_count: z.number().int().nonnegative(),
});

export const traceLotOptionSchema = z.object({
  lot_number: z.number().int().positive(),
  name: z.string(),
  total_count: z.number().int().nonnegative(),
});

const flowNodeSchema = z.object({
  area_sqft: z.number().nonnegative().optional(),
  id: z.string(),
  label: z.string(),
  slabs: z.number().int().nonnegative().optional(),
  value: z.number().nonnegative(),
});

const flowLinkSchema = z.object({
  source: z.string(),
  target: z.string(),
  value: z.number().nonnegative(),
});

const flowPanelSchema = z.object({
  links: z.array(flowLinkSchema),
  nodes: z.array(flowNodeSchema),
});

const quarryBlockSchema = z.object({
  code: z.string(),
  dressed_m3: z.number().nonnegative(),
  quarry: z.string(),
  received_m3: z.number().nonnegative(),
  slabs_m3: z.number().nonnegative(),
  sold_sqft: z.number().nonnegative(),
  status: z.string(),
  yield_pct: z.number().nonnegative().nullable(),
});

export const traceQuarryFlowSchema = z.object({
  blocks: z.array(quarryBlockSchema).optional(),
  flow: flowPanelSchema,
  metrics: z.object({
    blocks: z.number().int().nonnegative(),
    received_m3: z.number().nonnegative(),
    slabs_m3: z.number().nonnegative(),
    slabs_sqft: z.number().nonnegative(),
    sold_sqft: z.number().nonnegative(),
  }),
  quarry: z.string().nullable(),
});
