"use client";

import { type SankeyLink, type SankeyNode, sankey, sankeyLinkHorizontal } from "d3-sankey";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { TraceFlowLink, TraceFlowNode, TraceFlowPanel } from "@/types/trace";

type FlowNode = TraceFlowNode;
type FlowLink = TraceFlowLink;
type LaidNode = SankeyNode<FlowNode, FlowLink>;
type LaidLink = SankeyLink<FlowNode, FlowLink>;

const LINK_PATH = sankeyLinkHorizontal<FlowNode, FlowLink>();

const NODE_FILL: Record<string, string> = {
  Available: "rgb(var(--chart-1-rgb))",
  "Awaiting dressing": "var(--muted-foreground)",
  Dressed: "rgb(var(--chart-2-rgb))",
  "Dressing loss": "var(--destructive)",
  "In lots": "rgb(var(--chart-4-rgb))",
  Processing: "rgb(var(--chart-3-rgb))",
  Received: "rgb(var(--chart-1-rgb))",
  Reserved: "rgb(var(--chart-5-rgb))",
  Sawn: "rgb(var(--chart-2-rgb))",
  Scrapped: "var(--destructive)",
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

function truncate(text: string, length = 18): string {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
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

interface FlowNodeShapeProps extends FlowShapeProps {
  node: LaidNode;
}

function nodeLabelPosition(node: LaidNode) {
  return node.depth === 0
    ? { anchor: "start" as const, x: (node.x1 ?? 0) + 4 }
    : { anchor: "end" as const, x: (node.x0 ?? 0) - 4 };
}

function FlowNodeShape({ active, activate, clearActive, digits, node, unit }: FlowNodeShapeProps) {
  const sourceNode = node.targetLinks?.[0]?.source as LaidNode | undefined;
  const share = sourceNode ? percent(node.value ?? 0, sourceNode.value ?? 0) : "100%";
  const value = formatValue(node.value ?? 0, digits);
  const description = `${node.label} · ${value} ${unit} · ${share}${sourceNode ? ` of ${sourceNode.label}` : ""}`;
  const { anchor, x } = nodeLabelPosition(node);
  const middle = ((node.y0 ?? 0) + (node.y1 ?? 0)) / 2;
  const focus = useCallback(() => activate(node.id), [activate, node.id]);
  const highlighted = active !== null && node.id === active;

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
          width={Math.max(1, (node.x1 ?? 0) - (node.x0 ?? 0))}
          x={node.x0 ?? 0}
          y={node.y0 ?? 0}
        />
        <text className="fill-foreground text-xs" textAnchor={anchor} x={x} y={middle - 5}>
          {truncate(node.label)}
        </text>
        <text
          className="fill-muted-foreground text-[10px]"
          textAnchor={anchor}
          x={x}
          y={middle + 7}
        >
          {value} {unit}
        </text>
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
      .nodeWidth(12)
      .nodePadding(18)
      .extent([
        [8, 8],
        [size.width - 8, size.height - 8],
      ]);
    return generator({
      links: panel.links.map((link) => ({ ...link })),
      nodes: panel.nodes.map((node) => ({ ...node, fixedValue: node.value })),
    });
  }, [panel, size]);

  const clearActive = useCallback(() => setActive(null), []);
  const activate = useCallback((id: string) => setActive(id), []);

  return (
    <div className="h-full w-full" ref={wrapperRef}>
      {panel.nodes.length === 0 ? (
        <div className="flex h-full items-center justify-center text-muted-foreground text-xs">
          No data in this period.
        </div>
      ) : null}
      {panel.nodes.length > 0 && graph ? (
        <TooltipProvider>
          <svg
            aria-label={`${label} flow`}
            className="h-full w-full overflow-visible"
            viewBox={`0 0 ${size.width} ${size.height}`}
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
