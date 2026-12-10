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
  /** The record's own date as `YYYY-MM-DD`, when the record carries one. */
  date?: string | null;
  /** The processing entry a grouped processing node's details sheet opens; absent or null otherwise. */
  detailRecord?: TraceNodeRecord | null;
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
  areaSqft?: number;
  id: string;
  label: string;
  slabs?: number;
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

export interface TraceQuarryMetrics {
  blocks: number;
  receivedM3: number;
  slabsM3: number;
  slabsSqft: number;
  soldSqft: number;
}

/** One purchased block's volume chain in a quarry flow read; volumes are m³, sold area is sq ft. */
export interface TraceQuarryBlock {
  code: string;
  dressedM3: number;
  quarry: string;
  receivedM3: number;
  slabsM3: number;
  soldSqft: number;
  status: string;
  /** Slab volume as a percentage of received volume; null when nothing was received. */
  yieldPct: number | null;
}

/** One quarry flow read: the four metrics, the m³ flow from receiving to the stockyard, and the blocks when the read carries them. */
export interface TraceQuarryFlow {
  blocks?: TraceQuarryBlock[];
  flow: TraceFlowPanel;
  metrics: TraceQuarryMetrics;
  quarry: string | null;
}

export type TraceMode = "quarry" | TraceRecordMode;

/** The quarry scope a trace remembers: a quarry id ("" for all quarries) and its period. */
export interface TraceQuarrySelection {
  period: BlockActivityPeriod;
  quarry: string;
}
