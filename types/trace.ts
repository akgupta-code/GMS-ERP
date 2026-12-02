import type { BlockActivityPeriod } from "@/types/production-reports";

/** The record a trace node stands for. */
export type TraceNodeKind =
  | "block"
  | "receipt"
  | "dressing"
  | "piece"
  | "sawing"
  | "processing"
  | "slab"
  | "lot"
  | "scrap"
  | "booking"
  | "sale"
  | "available";

/** One displayed figure; counts and areas stay numbers, labels carry their own unit. */
export interface TraceMetric {
  label: string;
  unit: string | null;
  value: number | string;
}

/** A module record a trace can start from; the toggle shows only block and lot of these. */
export type TraceRecordMode =
  | "block"
  | "lot"
  | "receipt"
  | "dressing"
  | "sawing"
  | "processing"
  | "slab"
  | "scrap"
  | "booking"
  | "sale";

export interface TraceNodeRecord {
  code: string;
  kind: TraceRecordMode;
}

export interface TraceNode {
  id: string;
  kind: TraceNodeKind;
  metrics: TraceMetric[];
  /** The value the module page's table search should use; null for a module-only node. */
  query: string | null;
  /** The module record this node stands for, when a trace can start from it; null otherwise. */
  record: TraceNodeRecord | null;
  /** The record code the node card prints; block and piece codes are formatted on render. */
  ref: string;
  /** A record status from the shared vocabulary when the kind has one. */
  status: string | null;
  subtitle: string;
  title: string;
}

export interface TraceEdge {
  label: string;
  source: string;
  target: string;
}

/**
 * One trace picture: the root summary for the stat strip and the canvas's nodes and edges. `focus`
 * is the node the trace started from; it is `root` in every read.
 */
export interface TraceGraph {
  edges: TraceEdge[];
  focus: string;
  nodes: TraceNode[];
  root: TraceNode;
}

/** One block the trace page can open. */
export interface TraceBlockOption {
  blockCode: string;
  colour: string;
  purchaseNumber: number;
  quarry: string;
}

/** One lot the trace page can open. */
export interface TraceLotOption {
  lotCode: string;
  name: string;
}

/** The picker's one row/label shape: a code and the optional line shown under it. */
export interface TracePickerOption {
  code: string;
  detail?: string;
}

export interface TraceFlowNode {
  id: string;
  label: string;
  value: number;
}

export interface TraceFlowLink {
  source: string;
  target: string;
  value: number;
}

export interface TraceFlowPanel {
  links: TraceFlowLink[];
  nodes: TraceFlowNode[];
}

export interface TraceQuarryBlock {
  code: string;
  pieces: number;
  receivedM3: number;
  slabs: number;
  soldSqft: number;
  status: string;
}

export interface TraceQuarryMetrics {
  blocks: number;
  receivedM3: number;
  sawnSqft: number;
  soldSqft: number;
}

/** One quarry flow read: the four metrics, the two unit-safe panels and the scoped blocks. */
export interface TraceQuarryFlow {
  area: TraceFlowPanel;
  blocks: TraceQuarryBlock[];
  metrics: TraceQuarryMetrics;
  quarry: string | null;
  volume: TraceFlowPanel;
}

export type TraceMode = "quarry" | TraceRecordMode;

/** The quarry scope a trace remembers: a quarry id ("" for all quarries) and its period. */
export interface TraceQuarrySelection {
  period: BlockActivityPeriod;
  quarry: string;
}
