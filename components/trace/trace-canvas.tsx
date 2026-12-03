"use client";

import "@xyflow/react/dist/style.css";
import {
  Background,
  ControlButton,
  Controls,
  MiniMap,
  type NodeTypes,
  type OnMoveStart,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import { Maximize2Icon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TraceNode } from "@/components/trace/trace-node";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import { layoutTrace, type TraceDirection } from "@/lib/trace/layout";
import { traceViewport } from "@/lib/trace/viewport";
import type { TraceGraph, TraceNode as TraceNodeRecord } from "@/types/trace";

const nodeTypes = { trace: TraceNode } satisfies NodeTypes;

interface TraceCanvasProps {
  graph: TraceGraph;
  onSelectNode: (node: TraceNodeRecord) => void;
}

interface CanvasProps extends TraceCanvasProps {
  direction: TraceDirection;
}

interface CanvasSize {
  height: number;
  width: number;
}

function Canvas({ direction, graph, onSelectNode }: CanvasProps) {
  const { bounds, edges, focus, nodes } = useMemo(
    () => layoutTrace(graph, direction, onSelectNode),
    [direction, graph, onSelectNode]
  );
  const { setViewport } = useReactFlow();
  const [wrapper, setWrapper] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState<CanvasSize | null>(null);
  const userMoved = useRef(false);
  const previousSize = useRef<CanvasSize | null>(null);
  const wrapperRef = useCallback((element: HTMLDivElement | null) => setWrapper(element), []);
  const compact = direction === "TB";
  const viewport = useMemo(
    () => (size === null ? null : traceViewport(size, bounds, direction, focus)),
    [bounds, direction, focus, size]
  );

  useEffect(() => {
    if (!wrapper) return;
    const measure = () => {
      const next = { height: wrapper.clientHeight, width: wrapper.clientWidth };
      if (next.width <= 0 || next.height <= 0) return;
      setSize((current) =>
        current && current.width === next.width && current.height === next.height ? current : next
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [wrapper]);

  // The first paint already uses defaultViewport; later size changes refit unless the user moved.
  useEffect(() => {
    if (!(size && viewport)) return;
    const previous = previousSize.current;
    previousSize.current = size;
    if (previous === null || userMoved.current) return;
    setViewport(viewport).catch(() => undefined);
  }, [setViewport, size, viewport]);

  const handleMoveStart: OnMoveStart = useCallback((event) => {
    if (event !== null) userMoved.current = true;
  }, []);

  const fitView = useCallback(() => {
    if (!(size && viewport)) return;
    userMoved.current = false;
    setViewport(viewport).catch(() => undefined);
  }, [setViewport, size, viewport]);

  return (
    <div className="trace-canvas h-full w-full" ref={wrapperRef}>
      {size && viewport ? (
        <ReactFlow
          defaultViewport={viewport}
          edges={edges}
          elementsSelectable
          maxZoom={1.5}
          minZoom={0.2}
          nodes={nodes}
          nodesConnectable={false}
          nodesDraggable={false}
          nodesFocusable={false}
          nodeTypes={nodeTypes}
          onMoveStart={handleMoveStart}
        >
          <Background color="var(--border)" gap={20} size={1} />
          {compact ? (
            <Panel position="bottom-left">
              <Button
                aria-label="Fit view"
                className="size-11"
                onClick={fitView}
                size="icon"
                type="button"
                variant="outline"
              >
                <Maximize2Icon aria-hidden="true" />
              </Button>
            </Panel>
          ) : (
            <Controls position="bottom-left" showFitView={false} showInteractive={false}>
              <ControlButton aria-label="Fit view" onClick={fitView} title="Fit view" type="button">
                <Maximize2Icon aria-hidden="true" />
              </ControlButton>
            </Controls>
          )}
          {graph.nodes.length > 25 ? (
            <MiniMap className="trace-minimap" pannable position="top-right" zoomable />
          ) : null}
        </ReactFlow>
      ) : null}
    </div>
  );
}

export default function TraceCanvas({ graph, onSelectNode }: TraceCanvasProps) {
  const compact = useMediaQuery("(max-width: 767px)");
  const direction = compact ? "TB" : "LR";
  return (
    <ReactFlowProvider key={`${direction}:${graph.root.id}`}>
      <Canvas direction={direction} graph={graph} onSelectNode={onSelectNode} />
    </ReactFlowProvider>
  );
}
