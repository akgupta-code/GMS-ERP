import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";
import type { TraceGraph, TraceNode } from "@/types/trace";

export type TraceDirection = "LR" | "TB";

export interface TraceFlowNodeData {
  direction: TraceDirection;
  node: TraceNode;
  onSelect: () => void;
  [key: string]: unknown;
}

export type TraceFlowNode = Node<TraceFlowNodeData, "trace">;
export type TraceFlowEdge = Edge;

const NODE_WIDTH = 236;
const COMPACT_NODE_WIDTH = 184;
const NODE_BASE_HEIGHT = 92;
const NODE_METRIC_HEIGHT = 18;

function metricRows(direction: TraceDirection): number {
  return direction === "TB" ? 2 : 3;
}

function nodeWidth(direction: TraceDirection): number {
  return direction === "TB" ? COMPACT_NODE_WIDTH : NODE_WIDTH;
}

function nodeHeight(node: TraceNode, direction: TraceDirection): number {
  return (
    NODE_BASE_HEIGHT + Math.min(node.metrics.length, metricRows(direction)) * NODE_METRIC_HEIGHT
  );
}

/** Lays the graph out with dagre; the flow runs left-to-right, or top-down on a phone. */
export function layoutTrace(
  graph: TraceGraph,
  direction: TraceDirection,
  onSelect: (node: TraceNode) => void
): { nodes: TraceFlowNode[]; edges: TraceFlowEdge[] } {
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
  const nodes: TraceFlowNode[] = graph.nodes.map((node) => {
    const position = layout.node(node.id);
    const height = heights.get(node.id) ?? NODE_BASE_HEIGHT;
    return {
      data: { direction, node, onSelect: () => onSelect(node) },
      height,
      id: node.id,
      position: { x: position.x - width / 2, y: position.y - height / 2 },
      type: "trace",
      width,
    };
  });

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

  return { edges, nodes };
}
