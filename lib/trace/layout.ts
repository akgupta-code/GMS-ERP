import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";
import type { TraceBounds } from "@/lib/trace/viewport";
import type { TraceGraph, TraceNode } from "@/types/trace";

export type TraceDirection = "LR" | "TB";

export interface TraceFlowNodeData {
  /** The card's centre in the graph's coordinates; the canvas pans to it when the card takes focus. */
  centre: { x: number; y: number };
  direction: TraceDirection;
  /** The node the trace started from; it is drawn with the focus emphasis. */
  focused: boolean;
  node: TraceNode;
  [key: string]: unknown;
}

export type TraceFlowNode = Node<TraceFlowNodeData, "trace">;
export type TraceFlowEdge = Edge;

const NODE_WIDTH = 236;
const COMPACT_NODE_WIDTH = 184;
const NODE_BASE_HEIGHT = 92;
const NODE_METRIC_HEIGHT = 18;
const NODE_DATE_HEIGHT = 18;

/** Metric rows a card shows; a phone's narrower card fits fewer. Layout and the card both read it. */
export const TRACE_METRIC_ROWS: Record<TraceDirection, number> = { LR: 3, TB: 2 };

/** Metrics a card leaves out; the node's sheet lists all of them. */
export function hiddenMetricCount(node: TraceNode, direction: TraceDirection): number {
  return Math.max(0, node.metrics.length - TRACE_METRIC_ROWS[direction]);
}

function nodeWidth(direction: TraceDirection): number {
  return direction === "TB" ? COMPACT_NODE_WIDTH : NODE_WIDTH;
}

/** A card's height: its frame, its date line, its shown metric rows and the "+N" row when metrics are hidden. */
function nodeHeight(node: TraceNode, direction: TraceDirection): number {
  const shownRows = Math.min(node.metrics.length, TRACE_METRIC_ROWS[direction]);
  const moreRow = hiddenMetricCount(node, direction) > 0 ? 1 : 0;
  return (
    NODE_BASE_HEIGHT +
    (node.date ? NODE_DATE_HEIGHT : 0) +
    (shownRows + moreRow) * NODE_METRIC_HEIGHT
  );
}

/** Lays the graph out with dagre; the flow runs left-to-right, or top-down on a phone. */
export function layoutTrace(
  graph: TraceGraph,
  direction: TraceDirection
): {
  bounds: TraceBounds;
  edges: TraceFlowEdge[];
  focus: TraceBounds | null;
  nodes: TraceFlowNode[];
} {
  const layout = new dagre.graphlib.Graph();
  layout.setDefaultEdgeLabel(() => ({}));
  layout.setGraph({
    marginx: 24,
    marginy: 24,
    nodesep: 28,
    rankdir: direction,
    ranksep: direction === "LR" ? 80 : 56,
  });

  const width = nodeWidth(direction);
  const heights = new Map<string, number>();
  for (const node of graph.nodes) {
    const height = nodeHeight(node, direction);
    heights.set(node.id, height);
    layout.setNode(node.id, { height, width });
  }
  for (const edge of graph.edges) {
    layout.setEdge(edge.source, edge.target);
  }
  dagre.layout(layout);

  const kinds = new Map(graph.nodes.map((node) => [node.id, node.kind]));
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let focus: TraceBounds | null = null;
  const nodes: TraceFlowNode[] = graph.nodes.map((node) => {
    const position = layout.node(node.id);
    const height = heights.get(node.id) ?? NODE_BASE_HEIGHT;
    const x = position.x - width / 2;
    const y = position.y - height / 2;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + width);
    maxY = Math.max(maxY, y + height);
    const focused = node.id === graph.focus;
    if (focused) focus = { height, width, x, y };
    return {
      data: {
        centre: { x: x + width / 2, y: y + height / 2 },
        direction,
        focused,
        node,
      },
      height,
      id: node.id,
      position: { x, y },
      type: "trace",
      width,
    };
  });
  const bounds: TraceBounds =
    nodes.length === 0
      ? { height: 0, width: 0, x: 0, y: 0 }
      : { height: maxY - minY, width: maxX - minX, x: minX, y: minY };

  const edges: TraceFlowEdge[] = graph.edges.map((edge) => {
    const targetKind = kinds.get(edge.target);
    return {
      animated: targetKind === "processing" || targetKind === "booking",
      id: `${edge.source}->${edge.target}`,
      label: edge.label,
      labelBgBorderRadius: 0,
      labelBgStyle: { fill: "var(--background)" },
      labelStyle: { fill: "var(--muted-foreground)", fontSize: 10 },
      source: edge.source,
      target: edge.target,
      type: "smoothstep",
    };
  });

  return { bounds, edges, focus, nodes };
}
