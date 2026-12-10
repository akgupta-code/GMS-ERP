"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import {
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useId,
  useMemo,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { formatMasterRateAmount } from "@/lib/masters/master-data";
import { isFirstRateDate, periodSpan } from "@/lib/masters/master-rates";
import { cn } from "@/lib/utils";
import type { MasterRatePeriod, MasterRatePeriodStatus } from "@/types/master-rate";
import { formatDisplayDate } from "@/utils/format-date";
import { formatDecimal } from "@/utils/format-decimal";

interface MasterRateStepChartProps {
  /** Older periods exist beyond the loaded ones; the list offers them as "Show older". */
  hasOlder: boolean;
  loadingOlder: boolean;
  /** Adds an edit control to every period, the starting rate included. Omitted, no edit is offered. */
  onEdit?: (period: MasterRatePeriod) => void;
  onRemove: (period: MasterRatePeriod) => void;
  onShowOlder: () => void;
  /** The loaded periods, in any order. */
  periods: readonly MasterRatePeriod[];
  /** Every period of the master, so the summary can say how many are loaded. */
  total: number;
}

// The viewBox is the width of a 384px phone's chart, so its labels draw at 11px there and larger
// on wider sheets. The left gutter holds the longest y label, "₹1,25,000.50"; the bottom the x labels.
const WIDTH = 312;
const HEIGHT = 150;
const PAD = { bottom: 30, left: 84, right: 10, top: 14 };
const LABEL_SIZE = 11;
/** The offset from a line's y to its label's baseline, so the label sits on the line. */
const LABEL_BASELINE = 4;
/** Up to this many periods, every change gets a dot. Beyond it, only the current and scheduled points show. */
const DOT_LIMIT = 10;

/**
 * Where each period sits on the plot: evenly spaced by step, and the price scaled between the lowest
 * and highest. A flat history (one price throughout) is drawn through the middle of the plot.
 */
interface Scale {
  bottom: number;
  /** The baseline of the single y label that names the top price (or the flat price). */
  labelY: number;
  max: number;
  min: number;
  right: number;
  xs: number[];
  ys: number[];
}

/** The line as three paths by style: the past (and the connectors into it), the current, and the scheduled. */
interface LinePaths {
  current: string;
  muted: string;
  scheduled: string;
}

/** Oldest start first: the order a step line reads in, one step per period. */
function oldestFirst(periods: readonly MasterRatePeriod[]): MasterRatePeriod[] {
  return [...periods].sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn));
}

/** Newest start first: the order the list shows. */
function newestFirst(periods: readonly MasterRatePeriod[]): MasterRatePeriod[] {
  return [...periods].sort((a, b) => b.effectiveOn.localeCompare(a.effectiveOn));
}

function scaleOf(ascending: readonly MasterRatePeriod[]): Scale {
  const rates = ascending.map((period) => Number(period.rate));
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  const flat = max === min;
  const span = flat ? 1 : max - min;
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const middle = PAD.top + plotHeight / 2;
  const count = ascending.length;
  return {
    bottom: HEIGHT - PAD.bottom,
    labelY: (flat ? middle : PAD.top) + LABEL_BASELINE,
    max,
    min,
    right: WIDTH - PAD.right,
    xs: ascending.map((_, index) => PAD.left + (count > 1 ? index / (count - 1) : 0) * plotWidth),
    ys: rates.map((rate) => (flat ? middle : PAD.top + (1 - (rate - min) / span) * plotHeight)),
  };
}

function styleOf(status: MasterRatePeriodStatus): "current" | "muted" | "scheduled" {
  if (status === "current") {
    return "current";
  }
  return status === "scheduled" ? "scheduled" : "muted";
}

/**
 * The step line as one path per style, so a long history is three elements, not one per step. A
 * connector takes the style of the period it rises or falls into.
 */
function buildPaths(ascending: readonly MasterRatePeriod[], scale: Scale): LinePaths {
  const parts: Record<"current" | "muted" | "scheduled", string[]> = {
    current: [],
    muted: [],
    scheduled: [],
  };
  ascending.forEach((period, index) => {
    const x0 = scale.xs[index] ?? scale.right;
    const x1 = scale.xs[index + 1] ?? scale.right;
    const y = scale.ys[index] ?? scale.bottom;
    parts[styleOf(period.status)].push(`M${x0} ${y}H${x1}`);
    const next = ascending[index + 1];
    if (next) {
      parts[styleOf(next.status)].push(`M${x1} ${y}V${scale.ys[index + 1] ?? y}`);
    }
  });
  return {
    current: parts.current.join(""),
    muted: parts.muted.join(""),
    scheduled: parts.scheduled.join(""),
  };
}

/** The step nearest a point on the chart's width. */
function indexAt(svgX: number, count: number): number {
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const fraction = (svgX - PAD.left) / plotWidth;
  return Math.min(count - 1, Math.max(0, Math.round(fraction * (count - 1))));
}

/** The tooltip pins to the chart's left or right edge near the ends, and centres on the guide elsewhere. */
function edgeClass(percent: number): string {
  if (percent < 22) {
    return "left-0";
  }
  return percent > 78 ? "right-0" : "-translate-x-1/2";
}

interface StepChartSvgProps {
  ascending: readonly MasterRatePeriod[];
  /** The guide's point, when a step is read. */
  guide: { x: number; y: number } | null;
  label: string;
  paths: LinePaths;
  scale: Scale;
}

/**
 * The chart's drawing: the line, the points, the y labels, the first and last x labels, and the
 * scrub guide. It is a picture only; the slider around it carries the keyboard and pointer handling.
 */
function StepChartSvg({ ascending, guide, label, paths, scale }: StepChartSvgProps) {
  const { bottom, labelY, max, min, right, xs, ys } = scale;
  const dense = ascending.length > DOT_LIMIT;
  const [first] = ascending;
  const last = ascending.at(-1);
  return (
    <svg
      aria-label={label}
      className="block h-auto w-full overflow-visible"
      role="img"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    >
      <line className="stroke-border" x1={PAD.left} x2={right} y1={bottom} y2={bottom} />
      <text
        className="fill-muted-foreground tabular-nums"
        fontSize={LABEL_SIZE}
        textAnchor="end"
        x={PAD.left - 6}
        y={labelY}
      >
        {formatMasterRateAmount(max)}
      </text>
      {min === max ? null : (
        <text
          className="fill-muted-foreground tabular-nums"
          fontSize={LABEL_SIZE}
          textAnchor="end"
          x={PAD.left - 6}
          y={bottom - 2}
        >
          {formatMasterRateAmount(min)}
        </text>
      )}
      {first ? (
        <text
          className="fill-muted-foreground"
          fontSize={LABEL_SIZE}
          textAnchor="start"
          x={PAD.left}
          y={HEIGHT - 6}
        >
          {isFirstRateDate(first.effectiveOn)
            ? "From the start"
            : formatDisplayDate(first.effectiveOn)}
        </text>
      ) : null}
      {last ? (
        <text
          className="fill-muted-foreground"
          fontSize={LABEL_SIZE}
          textAnchor="end"
          x={right}
          y={HEIGHT - 6}
        >
          {formatDisplayDate(last.effectiveOn)}
        </text>
      ) : null}
      <path
        className="fill-none stroke-muted-foreground"
        d={paths.muted}
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
      <path
        className="fill-none stroke-muted-foreground"
        d={paths.scheduled}
        strokeDasharray="4 4"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
      <path
        className="fill-none stroke-primary"
        d={paths.current}
        strokeWidth={2.5}
        vectorEffect="non-scaling-stroke"
      />
      {ascending.map((period, index) => {
        const x = xs[index] ?? right;
        const y = ys[index] ?? bottom;
        if (period.status === "current") {
          return <circle className="fill-primary" cx={x} cy={y} key={period.id} r={4.5} />;
        }
        if (period.status === "scheduled") {
          return (
            <circle
              className="fill-card stroke-muted-foreground"
              cx={x}
              cy={y}
              key={period.id}
              r={3.5}
              strokeDasharray="2 2"
              strokeWidth={1.25}
            />
          );
        }
        return dense ? null : (
          <circle className="fill-muted-foreground" cx={x} cy={y} key={period.id} r={2.5} />
        );
      })}
      {guide ? (
        <g>
          <line
            className="stroke-foreground"
            strokeDasharray="2 3"
            x1={guide.x}
            x2={guide.x}
            y1={PAD.top}
            y2={bottom}
          />
          <circle
            className="fill-background stroke-foreground"
            cx={guide.x}
            cy={guide.y}
            r={4}
            strokeWidth={1.5}
          />
        </g>
      ) : null}
    </svg>
  );
}

interface ScrubChartProps {
  ascending: readonly MasterRatePeriod[];
  label: string;
  paths: LinePaths;
  scale: Scale;
}

/**
 * The chart as a slider. The pointer, a finger, or the arrow keys move the guide to the nearest step
 * and show its value; leaving the chart or its focus clears it. Escape is left to the sheet. The
 * slider is focusable and announces the step it is on.
 */
function ScrubChart({ ascending, label, paths, scale }: ScrubChartProps) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const count = ascending.length;
  const readAt = active ?? count - 1;
  const readPeriod = ascending[readAt];
  const readText = readPeriod
    ? `${formatMasterRateAmount(readPeriod.rate)} · ${periodSpan(readPeriod)}`
    : "";
  const tooltipId = `${id}-tooltip`;
  const guideX = active === null ? null : (scale.xs[active] ?? null);
  const guideY = active === null ? null : (scale.ys[active] ?? null);
  const percent = guideX === null ? 0 : (guideX / WIDTH) * 100;

  const pointerAt = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      setActive(indexAt(((event.clientX - box.left) / box.width) * WIDTH, count));
    },
    [count]
  );
  const clear = useCallback(() => setActive(null), []);
  // A pointer leaving a touch clears nothing: the tap's reading stays until focus moves.
  const leave = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch") {
      setActive(null);
    }
  }, []);
  // Keyboard focus reads the last step; a pointer's focus keeps the step the pointer chose.
  const focus = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      if (event.currentTarget.matches(":focus-visible")) {
        setActive(count - 1);
      }
    },
    [count]
  );
  const keyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const step = event.key === "ArrowLeft" ? -1 : 1;
        setActive(Math.min(count - 1, Math.max(0, readAt + step)));
      }
    },
    [count, readAt]
  );

  return (
    <div
      aria-describedby={active === null ? undefined : tooltipId}
      aria-label="Price over time. Use the arrow keys to read each step."
      aria-valuemax={count}
      aria-valuemin={1}
      aria-valuenow={readAt + 1}
      aria-valuetext={readText}
      className="relative touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onBlur={clear}
      onFocus={focus}
      onKeyDown={keyDown}
      onPointerDown={pointerAt}
      onPointerLeave={leave}
      onPointerMove={pointerAt}
      role="slider"
      tabIndex={0}
    >
      <StepChartSvg
        ascending={ascending}
        guide={guideX === null || guideY === null ? null : { x: guideX, y: guideY }}
        label={label}
        paths={paths}
        scale={scale}
      />
      {active === null ? null : (
        <div
          className={cn(
            "pointer-events-none absolute top-0 whitespace-nowrap border bg-popover px-2 py-1 text-popover-foreground text-xs tabular-nums shadow-md",
            edgeClass(percent)
          )}
          id={tooltipId}
          style={percent >= 22 && percent <= 78 ? { left: `${percent}%` } : undefined}
        >
          {readText}
        </div>
      )}
    </div>
  );
}

interface PeriodRowProps {
  onEdit?: (period: MasterRatePeriod) => void;
  onRemove: (period: MasterRatePeriod) => void;
  period: MasterRatePeriod;
}

/** One period as a list row: its span and inputs on the left, its amount and controls on the right. */
function PeriodRow({ onEdit, onRemove, period }: PeriodRowProps) {
  const current = period.status === "current";
  const amount = formatMasterRateAmount(period.rate);
  const edit = useCallback(() => onEdit?.(period), [onEdit, period]);
  const remove = useCallback(() => onRemove(period), [onRemove, period]);
  const inputs =
    period.fixedAmount === null ||
    period.productionEstimate === null ||
    period.variableRate === null
      ? null
      : `${formatMasterRateAmount(period.fixedAmount)} / month · ${formatDecimal(
          Number(period.productionEstimate)
        )} sq. ft. / month · ${formatMasterRateAmount(period.variableRate)} / sq. ft.`;
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span
          className={cn(
            "wrap-break-word text-sm tabular-nums",
            current ? "font-medium text-foreground" : "text-muted-foreground"
          )}
        >
          {periodSpan(period)}
        </span>
        {inputs === null ? null : (
          <span className="wrap-break-word text-muted-foreground text-xs tabular-nums">
            {inputs}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span
          className={cn(
            "text-right text-sm tabular-nums",
            current ? "font-semibold text-foreground" : "text-muted-foreground"
          )}
        >
          {amount}
        </span>
        <span
          className={cn(
            "flex justify-end",
            onEdit === undefined ? "w-11 sm:w-7" : "w-16 gap-1 sm:w-14"
          )}
        >
          {onEdit === undefined ? null : (
            <Button
              aria-label={`Edit ${amount} rate from ${formatDisplayDate(period.effectiveOn)}`}
              className="text-muted-foreground max-sm:size-11"
              onClick={edit}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <PencilIcon aria-hidden="true" />
            </Button>
          )}
          {period.isFloor ? null : (
            <Button
              aria-label={`Remove ${amount} rate from ${formatDisplayDate(period.effectiveOn)}`}
              className="text-muted-foreground hover:text-destructive max-sm:size-11"
              onClick={remove}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          )}
        </span>
      </span>
    </li>
  );
}

/**
 * A price history as a step chart over the loaded periods, above its list. Periods are spaced evenly.
 * One period has no change to draw, so only the list shows. The list is the accessible source; the
 * chart is summarised in its label and reads step by step.
 */
export function MasterRateStepChart({
  hasOlder,
  loadingOlder,
  onEdit,
  onRemove,
  onShowOlder,
  periods,
  total,
}: MasterRateStepChartProps) {
  const ascending = useMemo(() => oldestFirst(periods), [periods]);
  const scale = useMemo(() => scaleOf(ascending), [ascending]);
  const paths = useMemo(() => buildPaths(ascending, scale), [ascending, scale]);
  const count = ascending.length;
  const label = `Price from ${formatMasterRateAmount(scale.min)} to ${formatMasterRateAmount(scale.max)} across ${count}${total > count ? ` of ${total}` : ""} periods`;
  return (
    <div className="flex flex-col gap-4">
      {count > 1 ? (
        <ScrubChart ascending={ascending} label={label} paths={paths} scale={scale} />
      ) : null}
      <ol aria-label="Price periods" className="flex flex-col divide-y divide-border">
        {newestFirst(periods).map((period) => (
          <PeriodRow key={period.id} onEdit={onEdit} onRemove={onRemove} period={period} />
        ))}
      </ol>
      {hasOlder ? (
        <div>
          <Button
            aria-busy={loadingOlder || undefined}
            disabled={loadingOlder}
            onClick={onShowOlder}
            size="sm"
            type="button"
            variant="ghost"
          >
            Show older
          </Button>
        </div>
      ) : null}
    </div>
  );
}
