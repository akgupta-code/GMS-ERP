"use client";

import {
  type SankeyLink,
  type SankeyNode,
  sankey,
  sankeyLeft,
  sankeyLinkHorizontal,
} from "d3-sankey";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { TraceFlowLink, TraceFlowNode, TraceFlowPanel } from "@/types/trace";

type FlowNode = TraceFlowNode;
type FlowLink = TraceFlowLink;
type LaidNode = SankeyNode<FlowNode, FlowLink>;
type LaidLink = SankeyLink<FlowNode, FlowLink>;

const LINK_PATH = sankeyLinkHorizontal<FlowNode, FlowLink>();
/** Below this width the six columns crowd their labels, so a narrower panel scrolls sideways. */
const MIN_WIDTH = 800;
const LABEL_EDGE = 12;
const LABEL_LENGTH = 16;
const LABEL_STEP = 28;

const NODE_FILL: Record<string, string> = {
  Available: "rgb(var(--chart-1-rgb))",
  "Awaiting dressing": "var(--muted-foreground)",
  "Awaiting sawing": "var(--muted-foreground)",
  Dressed: "rgb(var(--chart-2-rgb))",
  "Dressing loss": "var(--destructive)",
  "In lots": "rgb(var(--chart-4-rgb))",
  Processing: "var(--muted-foreground)",
  Received: "rgb(var(--chart-1-rgb))",
  Reserved: "rgb(var(--chart-5-rgb))",
  "Sawing loss": "var(--destructive)",
  Sawn: "rgb(var(--chart-3-rgb))",
  Scrapped: "var(--destructive)",
  Slabs: "rgb(var(--chart-4-rgb))",
  Sold: "var(--success)",
};

function fillFor(label: string): string {
  return NODE_FILL[label] ?? "rgb(var(--chart-1-rgb))";
}

function formatValue(value: number, digits: number): string {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

function percent(value: number, total: number): string {
  if (total <= 0) return "0%";
  const share = (value / total) * 100;
  return share > 0 && share < 1 ? `${share.toFixed(1)}%` : `${Math.round(share)}%`;
}

function truncate(text: string, length = LABEL_LENGTH): string {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

function middleOf(node: LaidNode): number {
  return ((node.y0 ?? 0) + (node.y1 ?? 0)) / 2;
}

/**
 * Label centres per column, pushed apart so no two labels in a column overlap and pulled back up
 * from the bottom edge when they would fall off it.
 */
function placeLabels(nodes: LaidNode[], height: number): Map<string, number> {
  const columns = new Map<number, LaidNode[]>();
  for (const node of nodes) {
    const depth = node.depth ?? 0;
    columns.set(depth, [...(columns.get(depth) ?? []), node]);
  }
  const placed = new Map<string, number>();
  for (const column of columns.values()) {
    const sorted = [...column].sort((a, b) => middleOf(a) - middleOf(b));
    const pushed: number[] = [];
    for (const node of sorted) {
      const previous = pushed.at(-1) ?? Number.NEGATIVE_INFINITY;
      pushed.push(Math.max(middleOf(node), previous + LABEL_STEP));
    }
    const fitted: number[] = [];
    let ceiling = height - LABEL_EDGE;
    for (let index = pushed.length - 1; index >= 0; index -= 1) {
      const y = Math.min(pushed[index] ?? ceiling, ceiling);
      fitted.unshift(y);
      ceiling = y - LABEL_STEP;
    }
    for (const [index, node] of sorted.entries()) {
      placed.set(node.id, fitted[index] ?? middleOf(node));
    }
  }
  return placed;
}

interface FlowShapeProps {
  activate: (id: string) => void;
  active: string | null;
  clearActive: () => void;
  digits: number;
  unit: string;
}

interface FlowLinkShapeProps extends FlowShapeProps {
  link: LaidLink;
}

function FlowLinkShape({ active, activate, clearActive, digits, link, unit }: FlowLinkShapeProps) {
  const source = link.source as LaidNode;
  const target = link.target as LaidNode;
  const path = LINK_PATH(link);
  const share = percent(link.value, source.value ?? 0);
  const description = `${source.label} to ${target.label} · ${formatValue(link.value, digits)} ${unit} · ${share} of ${source.label}`;
  const highlighted = active !== null && (source.id === active || target.id === active);
  const focus = useCallback(() => activate(source.id), [activate, source.id]);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          // biome-ignore lint/a11y/useSemanticElements: An SVG group carries the focusable flow item; no button element exists in SVG.
          <g
            aria-label={description}
            className="outline-none"
            onBlur={clearActive}
            onFocus={focus}
            onPointerEnter={focus}
            onPointerLeave={clearActive}
            role="button"
            tabIndex={0}
          />
        }
      >
        <path
          d={path ?? undefined}
          fill="none"
          stroke={fillFor(source.label)}
          strokeOpacity={highlighted ? 0.55 : 0.24}
          strokeWidth={Math.max(1, link.width ?? 1)}
        />
        <path d={path ?? undefined} fill="none" stroke="transparent" strokeWidth={12} />
      </TooltipTrigger>
      <TooltipContent>{description}</TooltipContent>
    </Tooltip>
  );
}

interface FlowNodeLabelProps {
  labelY: number;
  lastColumn: boolean;
  node: LaidNode;
  valueText: string;
}

/** Labels sit right of the bar on a card chip, except in the last column, which labels to the left. */
function FlowNodeLabel({ labelY, lastColumn, node, valueText }: FlowNodeLabelProps) {
  const name = truncate(node.label);
  const x0 = node.x0 ?? 0;
  const x1 = node.x1 ?? 0;
  const anchor = lastColumn ? "end" : "start";
  const x = lastColumn ? x0 - 4 : x1 + 6;
  const chipWidth = Math.max(name.length * 6.6, valueText.length * 5.8) + 8;

  return (
    <>
      {lastColumn ? null : (
        <rect fill="var(--card)" height={28} rx={2} width={chipWidth} x={x1 + 2} y={labelY - 15} />
      )}
      <text className="fill-foreground text-xs" textAnchor={anchor} x={x} y={labelY - 5}>
        {name}
        {name === node.label ? null : <title>{node.label}</title>}
      </text>
      <text className="fill-muted-foreground text-[10px]" textAnchor={anchor} x={x} y={labelY + 7}>
        {valueText}
      </text>
    </>
  );
}

interface FlowNodeShapeProps extends FlowShapeProps {
  labelY: number;
  lastColumn: boolean;
  node: LaidNode;
}

function FlowNodeShape({
  active,
  activate,
  clearActive,
  digits,
  labelY,
  lastColumn,
  node,
  unit,
}: FlowNodeShapeProps) {
  const sourceNode = node.targetLinks?.[0]?.source as LaidNode | undefined;
  const share = sourceNode ? percent(node.value ?? 0, sourceNode.value ?? 0) : "100%";
  const value = formatValue(node.value ?? 0, digits);
  const detail =
    node.areaSqft === undefined
      ? ""
      : ` · ${formatValue(node.areaSqft, 2)} sq ft · ${node.slabs ?? 0} slabs`;
  const description = `${node.label} · ${value} ${unit} · ${share}${sourceNode ? ` of ${sourceNode.label}` : ""}${detail}`;
  const focus = useCallback(() => activate(node.id), [activate, node.id]);
  const highlighted = active !== null && node.id === active;
  const x0 = node.x0 ?? 0;
  const x1 = node.x1 ?? 0;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          // biome-ignore lint/a11y/useSemanticElements: An SVG group carries the focusable flow item; no button element exists in SVG.
          <g
            aria-label={description}
            className="outline-none"
            onBlur={clearActive}
            onFocus={focus}
            onPointerEnter={focus}
            onPointerLeave={clearActive}
            role="button"
            tabIndex={0}
          />
        }
      >
        <rect
          fill={fillFor(node.label)}
          height={Math.max(1, (node.y1 ?? 0) - (node.y0 ?? 0))}
          opacity={highlighted || active === null ? 1 : 0.5}
          stroke={highlighted ? "var(--ring)" : undefined}
          strokeWidth={highlighted ? 2 : 0}
          width={Math.max(1, x1 - x0)}
          x={x0}
          y={node.y0 ?? 0}
        />
        <FlowNodeLabel
          labelY={labelY}
          lastColumn={lastColumn}
          node={node}
          valueText={`${value} ${unit}`}
        />
      </TooltipTrigger>
      <TooltipContent>{description}</TooltipContent>
    </Tooltip>
  );
}

interface FlowSankeyProps {
  digits: number;
  label: string;
  panel: TraceFlowPanel;
  unit: string;
}

export default function FlowSankey({ digits, label, panel, unit }: FlowSankeyProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ height: 0, width: 0 });
  const [active, setActive] = useState<string | null>(null);
  const layoutWidth = Math.max(size.width, MIN_WIDTH);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      setSize({ height: entry.contentRect.height, width: entry.contentRect.width });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const graph = useMemo(() => {
    if (panel.nodes.length === 0 || size.width <= 0 || size.height <= 0) return null;
    const generator = sankey<FlowNode, FlowLink>()
      .nodeId((node) => node.id)
      .nodeAlign(sankeyLeft)
      .nodeWidth(12)
      .nodePadding(18)
      .extent([
        [8, 8],
        [layoutWidth - 8, size.height - 8],
      ]);
    return generator({
      links: panel.links.map((link) => ({ ...link })),
      nodes: panel.nodes.map((node) => ({ ...node, fixedValue: node.value })),
    });
  }, [layoutWidth, panel, size.height, size.width]);

  const labelY = useMemo(
    () => (graph ? placeLabels(graph.nodes, size.height) : new Map<string, number>()),
    [graph, size.height]
  );
  const lastDepth = useMemo(
    () => Math.max(0, ...(graph?.nodes.map((node) => node.depth ?? 0) ?? [])),
    [graph]
  );

  const clearActive = useCallback(() => setActive(null), []);
  const activate = useCallback((id: string) => setActive(id), []);

  return (
    <div className="h-full w-full overflow-x-auto" ref={wrapperRef}>
      {panel.nodes.length === 0 ? (
        <div className="flex h-full items-center justify-center text-muted-foreground text-xs">
          No data in this period.
        </div>
      ) : null}
      {panel.nodes.length > 0 && graph ? (
        <TooltipProvider>
          <svg
            aria-label={`${label} flow`}
            className="block overflow-visible"
            height={size.height}
            viewBox={`0 0 ${layoutWidth} ${size.height}`}
            width={layoutWidth}
          >
            <g>
              {graph.links.map((link) => {
                const source = link.source as LaidNode;
                const target = link.target as LaidNode;
                return (
                  <FlowLinkShape
                    activate={activate}
                    active={active}
                    clearActive={clearActive}
                    digits={digits}
                    key={`${source.id}-${target.id}`}
                    link={link}
                    unit={unit}
                  />
                );
              })}
            </g>
            <g>
              {graph.nodes.map((node) => (
                <FlowNodeShape
                  activate={activate}
                  active={active}
                  clearActive={clearActive}
                  digits={digits}
                  key={node.id}
                  labelY={labelY.get(node.id) ?? middleOf(node)}
                  lastColumn={(node.depth ?? 0) === lastDepth}
                  node={node}
                  unit={unit}
                />
              ))}
            </g>
          </svg>
        </TooltipProvider>
      ) : null}
    </div>
  );
}
