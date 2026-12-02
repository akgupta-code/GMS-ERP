import { TRACE_PATH } from "@/constants/erp-navigation";
import type { TraceMode, TraceRecordMode } from "@/types/trace";

interface TraceModeBaseConfig {
  emptyHref: string;
  error: string;
  label: string;
  loadingMetrics: { label: string; value: string }[];
}

export interface TraceRecordModeConfig extends TraceModeBaseConfig {
  empty: string;
  href: (code: string) => string;
  kind: "record";
  notFound: string;
  param: string;
}

export interface TraceScopeModeConfig extends TraceModeBaseConfig {
  kind: "scope";
}

export type TraceModeConfig = TraceRecordModeConfig | TraceScopeModeConfig;

export const TRACE_MODES: Record<TraceMode, TraceModeConfig> = {
  block: {
    empty: "Choose a block",
    emptyHref: TRACE_PATH,
    error: "The block trace could not be loaded.",
    href: (code) => (code === "" ? TRACE_PATH : `${TRACE_PATH}?block=${encodeURIComponent(code)}`),
    kind: "record",
    label: "Block",
    loadingMetrics: ["Received", "Slabs", "In stock", "Sold"].map((label) => ({
      label,
      value: "",
    })),
    notFound: "Block not found",
    param: "block",
  },
  lot: {
    empty: "Choose a lot",
    emptyHref: `${TRACE_PATH}?mode=lot`,
    error: "The lot trace could not be loaded.",
    href: (code) =>
      code === "" ? `${TRACE_PATH}?mode=lot` : `${TRACE_PATH}?lot=${encodeURIComponent(code)}`,
    kind: "record",
    label: "Lot",
    loadingMetrics: ["Slabs", "Available", "Reserved", "Sold"].map((label) => ({
      label,
      value: "",
    })),
    notFound: "Lot not found",
    param: "lot",
  },
  quarry: {
    emptyHref: `${TRACE_PATH}?mode=quarry`,
    error: "The quarry flow could not be loaded.",
    kind: "scope",
    label: "Quarry",
    loadingMetrics: ["Blocks", "Received", "Sawn", "Sold"].map((label) => ({
      label,
      value: "",
    })),
  },
};

const MODE_KEYS = Object.keys(TRACE_MODES) as TraceMode[];

interface SearchReader {
  get: (key: string) => string | null;
}

/** The URL's mode and record code; `?mode=` opens a mode without a record. */
export function traceModeFromParams(search: SearchReader): { code: string; mode: TraceMode } {
  const explicit = search.get("mode");
  const mode: TraceMode =
    (explicit !== null && isTraceMode(explicit) ? explicit : null) ??
    MODE_KEYS.find((key) => {
      const config = TRACE_MODES[key];
      return config.kind === "record" && (search.get(config.param) ?? "").trim() !== "";
    }) ??
    "block";
  const config = TRACE_MODES[mode];
  return {
    code: config.kind === "record" ? (search.get(config.param) ?? "").trim() : "",
    mode,
  };
}

export function isTraceMode(value: string): value is TraceMode {
  return Object.hasOwn(TRACE_MODES, value);
}

export function isRecordTraceMode(value: TraceMode): value is TraceRecordMode {
  return TRACE_MODES[value].kind === "record";
}

export function recordModeConfig(mode: TraceRecordMode): TraceRecordModeConfig {
  return TRACE_MODES[mode] as TraceRecordModeConfig;
}
