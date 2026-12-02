"use client";

import "@xyflow/react/dist/style.css";
import {
  Background,
  Controls,
  getNodesBounds,
  MiniMap,
  type NodeTypes,
  type OnMoveStart,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { TraceNode } from "@/components/trace/trace-node";
import { useMediaQuery } from "@/hooks/use-media-query";
import { layoutTrace } from "@/lib/trace/layout";
import type { TraceGraph, TraceNode as TraceNodeRecord } from "@/types/trace";

const nodeTypes = { trace: TraceNode } satisfies NodeTypes;
const FIT_OPTIONS = { maxZoom: 1, padding: 32 };
const COMPACT_PADDING = { bottom: 40, left: 24, right: 24, top: 24 };
const COMPACT_FIT_OPTIONS = { maxZoom: 1, minZoom: 0.75, padding: COMPACT_PADDING };

interface TraceCanvasProps {
  graph: TraceGraph;
  onSelectNode: (node: TraceNodeRecord) => void;
}

interface CanvasProps extends TraceCanvasProps {
  direction: "LR" | "TB";
  fitOptions: typeof FIT_OPTIONS | typeof COMPACT_FIT_OPTIONS;
}

function Canvas({ direction, fitOptions, graph, onSelectNode }: CanvasProps) {
  const { edges, nodes } = useMemo(
    () => layoutTrace(graph, direction, onSelectNode),
    [direction, graph, onSelectNode]
  );
  const { fitView, getZoom, setViewport } = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const userMoved = useRef(false);
  const anchored = useRef(false);
  const pendingFrame = useRef<number | null>(null);
  const hasUserMoved = useCallback((): boolean => userMoved.current, []);
  const anchorCompactIfClamped = useCallback(() => {
    if (direction !== "TB") return;
    const zoom = getZoom();
    if (zoom > COMPACT_FIT_OPTIONS.minZoom + 0.001) return;
    const bounds = getNodesBounds(nodes);
    setViewport({
      x: COMPACT_PADDING.left - bounds.x * zoom,
      y: COMPACT_PADDING.top - bounds.y * zoom,
      zoom,
    });
  }, [direction, getZoom, nodes, setViewport]);
  const fitGraph = useCallback(
    async (duration?: number) => {
      await fitView({ ...fitOptions, duration });
      userMoved.current = false;
      anchorCompactIfClamped();
    },
    [anchorCompactIfClamped, fitOptions, fitView]
  );

  useEffect(() => {
    if (!nodesInitialized || anchored.current) return;
    anchored.current = true;
    const frame = requestAnimationFrame(anchorCompactIfClamped);
    return () => cancelAnimationFrame(frame);
  }, [anchorCompactIfClamped, nodesInitialized]);

  const handleMoveStart: OnMoveStart = useCallback((event) => {
    if (event !== null) userMoved.current = true;
  }, []);
  const handleFitView = useCallback(() => {
    userMoved.current = false;
  }, []);

  // A resize refits only while the user has not panned or zoomed since the last fit.
  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;
    let lastWidth = element.clientWidth;
    let lastHeight = element.clientHeight;
    const observer = new ResizeObserver((entries) => {
      const [entry] = entries;
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width === lastWidth && height === lastHeight) return;
      lastWidth = width;
      lastHeight = height;
      if (hasUserMoved()) return;
      if (pendingFrame.current !== null) cancelAnimationFrame(pendingFrame.current);
      pendingFrame.current = requestAnimationFrame(() => {
        pendingFrame.current = null;
        if (hasUserMoved()) return;
        fitGraph();
      });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (pendingFrame.current !== null) cancelAnimationFrame(pendingFrame.current);
    };
  }, [fitGraph, hasUserMoved]);

  return (
    <div className="trace-canvas h-full w-full" ref={wrapperRef}>
      <ReactFlow
        edges={edges}
        elementsSelectable
        fitView
        fitViewOptions={fitOptions}
        maxZoom={1.5}
        minZoom={0.2}
        nodes={nodes}
        nodesConnectable={false}
        nodesDraggable={false}
        nodesFocusable={false}
        nodeTypes={nodeTypes}
        onlyRenderVisibleElements
        onMoveStart={handleMoveStart}
      >
        <Background color="var(--border)" gap={20} size={1} />
        {direction === "LR" ? (
          <Controls
            fitViewOptions={fitOptions}
            onFitView={handleFitView}
            position="bottom-left"
            showInteractive={false}
          />
        ) : null}
        {graph.nodes.length > 25 ? (
          <MiniMap className="trace-minimap" pannable position="top-right" zoomable />
        ) : null}
      </ReactFlow>
    </div>
  );
}

export default function TraceCanvas({ graph, onSelectNode }: TraceCanvasProps) {
  const compact = useMediaQuery("(max-width: 767px)");
  const direction = compact ? "TB" : "LR";
  const fitOptions = compact ? COMPACT_FIT_OPTIONS : FIT_OPTIONS;
  return (
    <ReactFlowProvider key={`${direction}:${graph.root.id}`}>
      <Canvas
        direction={direction}
        fitOptions={fitOptions}
        graph={graph}
        onSelectNode={onSelectNode}
      />
    </ReactFlowProvider>
  );
}
