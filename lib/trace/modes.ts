import {
  BoxIcon,
  ClipboardListIcon,
  FactoryIcon,
  HammerIcon,
  HandshakeIcon,
  LayersIcon,
  type LucideIcon,
  MountainIcon,
  RecycleIcon,
  SparklesIcon,
  SquareIcon,
  TruckIcon,
} from "lucide-react";
import { TRACE_PATH } from "@/constants/erp-navigation";
import { TRACE_RECORD_KINDS } from "@/lib/trace/record-kinds";
import type { TraceMode, TraceRecordMode } from "@/types/trace";

interface TraceModeBaseConfig {
  emptyHref: string;
  error: string;
  icon: LucideIcon;
  label: string;
  loadingMetrics: { label: string; value: string }[];
}

export interface TraceRecordModeConfig extends TraceModeBaseConfig {
  empty: string;
  href: (code: string) => string;
  kind: "record";
  notFound: string;
  param: string;
  /** Whether the toggle's record view has a picker; stage records are entered from rows instead. */
  picker: boolean;
}

export interface TraceScopeModeConfig extends TraceModeBaseConfig {
  kind: "scope";
}

export type TraceModeConfig = TraceRecordModeConfig | TraceScopeModeConfig;

/** Selector order; the toggle and the default both read from this. */
export const TRACE_MODE_ORDER = ["quarry", "block", "lot"] as const satisfies readonly TraceMode[];

export type TraceToggleMode = (typeof TRACE_MODE_ORDER)[number];

export const DEFAULT_TRACE_MODE: TraceToggleMode = "quarry";

function metrics(labels: readonly string[]): { label: string; value: string }[] {
  return labels.map((label) => ({ label, value: "" }));
}

interface StageModeSpec {
  icon: LucideIcon;
  label: string;
  loading: readonly string[];
  param: string;
}

const STAGE_MODE_SPECS = {
  booking: {
    icon: ClipboardListIcon,
    label: "Booking",
    loading: ["Slabs", "Sq ft"],
    param: "booking",
  },
  dressing: {
    icon: HammerIcon,
    label: "Dressing",
    loading: ["Pieces", "Volume"],
    param: "dressing",
  },
  processing: {
    icon: SparklesIcon,
    label: "Processing",
    loading: ["Slabs", "Sq ft", "Furthest stage"],
    param: "processing",
  },
  receipt: { icon: TruckIcon, label: "Receipt", loading: ["Volume", "Size"], param: "receipt" },
  sale: { icon: HandshakeIcon, label: "Sale", loading: ["Slabs", "Sq ft"], param: "sale" },
  sawing: { icon: FactoryIcon, label: "Sawing", loading: ["Slabs", "Sq ft"], param: "sawing" },
  scrap: { icon: RecycleIcon, label: "Scrap", loading: ["Slabs", "Sq ft"], param: "scrap" },
  slab: { icon: SquareIcon, label: "Slab", loading: ["Size", "Sq ft", "Stage"], param: "slab" },
} as const satisfies Record<string, StageModeSpec>;

function stageMode(spec: StageModeSpec): TraceRecordModeConfig {
  return {
    empty: spec.label,
    emptyHref: TRACE_PATH,
    error: `The ${spec.label.toLowerCase()} trace could not be loaded.`,
    href: (code) =>
      code === "" ? TRACE_PATH : `${TRACE_PATH}?${spec.param}=${encodeURIComponent(code)}`,
    icon: spec.icon,
    kind: "record",
    label: spec.label,
    loadingMetrics: metrics(spec.loading),
    notFound: `${spec.label} not found`,
    param: spec.param,
    picker: false,
  };
}

export const TRACE_MODES: Record<TraceMode, TraceModeConfig> = {
  block: {
    empty: "Choose a block",
    emptyHref: `${TRACE_PATH}?mode=block`,
    error: "The block trace could not be loaded.",
    href: (code) =>
      code === "" ? `${TRACE_PATH}?mode=block` : `${TRACE_PATH}?block=${encodeURIComponent(code)}`,
    icon: BoxIcon,
    kind: "record",
    label: "Block",
    loadingMetrics: metrics(["Received", "Slabs", "In stock", "Sold"]),
    notFound: "Block not found",
    param: "block",
    picker: true,
  },
  booking: stageMode(STAGE_MODE_SPECS.booking),
  dressing: stageMode(STAGE_MODE_SPECS.dressing),
  lot: {
    empty: "Choose a lot",
    emptyHref: `${TRACE_PATH}?mode=lot`,
    error: "The lot trace could not be loaded.",
    href: (code) =>
      code === "" ? `${TRACE_PATH}?mode=lot` : `${TRACE_PATH}?lot=${encodeURIComponent(code)}`,
    icon: LayersIcon,
    kind: "record",
    label: "Lot",
    loadingMetrics: metrics(["Slabs", "Available", "Reserved", "Sold"]),
    notFound: "Lot not found",
    param: "lot",
    picker: true,
  },
  processing: stageMode(STAGE_MODE_SPECS.processing),
  quarry: {
    emptyHref: TRACE_PATH,
    error: "The quarry flow could not be loaded.",
    icon: MountainIcon,
    kind: "scope",
    label: "Quarry",
    loadingMetrics: metrics(["Purchased blocks", "Received", "Slab volume", "Sold"]),
  },
  receipt: stageMode(STAGE_MODE_SPECS.receipt),
  sale: stageMode(STAGE_MODE_SPECS.sale),
  sawing: stageMode(STAGE_MODE_SPECS.sawing),
  scrap: stageMode(STAGE_MODE_SPECS.scrap),
  slab: stageMode(STAGE_MODE_SPECS.slab),
};

interface SearchReader {
  get: (key: string) => string | null;
}

const LEADING_HASH = /^#/;

/** The URL's mode and record code; `?mode=` opens a toggle view without a record. A leading `#` (the display form) is dropped. */
export function traceModeFromParams(search: SearchReader): { code: string; mode: TraceMode } {
  const explicit = search.get("mode");
  const mode: TraceMode =
    (explicit !== null && isTraceMode(explicit) ? explicit : null) ??
    TRACE_RECORD_KINDS.find(
      (key) => (search.get(recordModeConfig(key).param) ?? "").trim() !== ""
    ) ??
    DEFAULT_TRACE_MODE;
  const config = TRACE_MODES[mode];
  const code = config.kind === "record" ? (search.get(config.param) ?? "").trim() : "";
  return { code: code.replace(LEADING_HASH, ""), mode };
}

/** The toggle's views and the quarry scope; a stage record is not a mode the toggle selects. */
export function isTraceMode(value: string): value is TraceToggleMode {
  return (TRACE_MODE_ORDER as readonly string[]).includes(value);
}

export function isRecordTraceMode(value: TraceMode): value is TraceRecordMode {
  return TRACE_MODES[value].kind === "record";
}

export function recordModeConfig(mode: TraceRecordMode): TraceRecordModeConfig {
  return TRACE_MODES[mode] as TraceRecordModeConfig;
}

/** The module record a stage-independent link opens: the trace of one record code. */
export function traceRecordHref(record: { code: string; kind: TraceRecordMode }): string {
  return recordModeConfig(record.kind).href(record.code);
}
