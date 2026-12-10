export type TraceViewportDirection = "LR" | "TB";

export interface TraceBounds {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface TraceContainer {
  height: number;
  width: number;
}

export interface TraceViewport {
  x: number;
  y: number;
  zoom: number;
}

/** The lowest zoom the trace canvas allows; a fit never goes below it, so a wide graph fits within it. */
export const TRACE_MIN_ZOOM = 0.05;
/** The largest zoom the trace canvas allows. */
export const TRACE_MAX_ZOOM = 1.5;

const DESKTOP_PADDING = 32;
const COMPACT_PADDING = { bottom: 40, left: 24, right: 24, top: 24 };
const COMPACT_MIN_ZOOM = 0.75;

function isMeasurable(container: TraceContainer, bounds: TraceBounds): boolean {
  return container.width > 0 && container.height > 0 && bounds.width > 0 && bounds.height > 0;
}

function fitZoom(
  container: TraceContainer,
  bounds: TraceBounds,
  padding: { bottom: number; left: number; right: number; top: number }
): number {
  const availableWidth = container.width - padding.left - padding.right;
  const availableHeight = container.height - padding.top - padding.bottom;
  if (availableWidth <= 0 || availableHeight <= 0) return 1;
  return Math.min(availableWidth / bounds.width, availableHeight / bounds.height);
}

function centredOffset(available: number, scaled: number): number {
  return (available - scaled) / 2;
}

/**
 * One compact axis: a graph that fits is centred; one that overflows is positioned so the focus
 * sits in the middle of the view, clamped so the graph never leaves the padded area.
 */
function compactOffset(
  padding: { start: number; size: number },
  origin: number,
  extent: number,
  zoom: number,
  focus: { start: number; size: number } | null
): number {
  const scaled = extent * zoom;
  const available = padding.size;
  const graphStart = padding.start - origin * zoom;
  if (scaled <= available) {
    return padding.start + centredOffset(available, scaled) - origin * zoom;
  }
  if (focus === null) return graphStart;
  const focusCentre = focus.start + focus.size / 2;
  const wanted = padding.start + available / 2 - focusCentre * zoom;
  const graphEnd = padding.start + available - scaled - origin * zoom;
  return Math.min(graphStart, Math.max(graphEnd, wanted));
}

/** The one viewport both the first paint and later resizes use. */
export function traceViewport(
  container: TraceContainer,
  bounds: TraceBounds,
  direction: TraceViewportDirection,
  focus: TraceBounds | null = null
): TraceViewport {
  if (!isMeasurable(container, bounds)) {
    return { x: 0, y: 0, zoom: 1 };
  }

  if (direction === "LR") {
    const padding = {
      bottom: DESKTOP_PADDING,
      left: DESKTOP_PADDING,
      right: DESKTOP_PADDING,
      top: DESKTOP_PADDING,
    };
    const zoom = Math.min(1, Math.max(TRACE_MIN_ZOOM, fitZoom(container, bounds, padding)));
    const scaledWidth = bounds.width * zoom;
    const scaledHeight = bounds.height * zoom;
    return {
      x:
        padding.left +
        centredOffset(container.width - padding.left - padding.right, scaledWidth) -
        bounds.x * zoom,
      y:
        padding.top +
        centredOffset(container.height - padding.top - padding.bottom, scaledHeight) -
        bounds.y * zoom,
      zoom,
    };
  }

  const zoom = Math.min(1, Math.max(COMPACT_MIN_ZOOM, fitZoom(container, bounds, COMPACT_PADDING)));
  const availableWidth = container.width - COMPACT_PADDING.left - COMPACT_PADDING.right;
  const availableHeight = container.height - COMPACT_PADDING.top - COMPACT_PADDING.bottom;
  const x = compactOffset(
    { size: availableWidth, start: COMPACT_PADDING.left },
    bounds.x,
    bounds.width,
    zoom,
    focus && { size: focus.width, start: focus.x }
  );
  const y = compactOffset(
    { size: availableHeight, start: COMPACT_PADDING.top },
    bounds.y,
    bounds.height,
    zoom,
    focus && { size: focus.height, start: focus.y }
  );
  return { x, y, zoom };
}
