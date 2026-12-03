import {
  BoxIcon,
  ClipboardListIcon,
  FactoryIcon,
  HammerIcon,
  HandshakeIcon,
  LayersIcon,
  type LucideIcon,
  PackageOpenIcon,
  RecycleIcon,
  ScissorsIcon,
  SparklesIcon,
  SquareIcon,
  TruckIcon,
} from "lucide-react";
import { SCRAP_PATH } from "@/constants/erp-navigation";
import type { RecordSection } from "@/lib/factory/record-sections";
import type { TraceNodeKind, TraceRecordMode } from "@/types/trace";

/** The small kind mark and label a node card and its sheet use. */
export const TRACE_KIND_APPEARANCE: Record<TraceNodeKind, { icon: LucideIcon; label: string }> = {
  available: { icon: PackageOpenIcon, label: "Available" },
  block: { icon: BoxIcon, label: "Block" },
  booking: { icon: ClipboardListIcon, label: "Booking" },
  dressing: { icon: HammerIcon, label: "Dressing" },
  lot: { icon: LayersIcon, label: "Lot" },
  piece: { icon: ScissorsIcon, label: "Piece" },
  processing: { icon: SparklesIcon, label: "Processing" },
  receipt: { icon: TruckIcon, label: "Receipt" },
  sale: { icon: HandshakeIcon, label: "Sale" },
  sawing: { icon: FactoryIcon, label: "Sawing" },
  scrap: { icon: RecycleIcon, label: "Scrap" },
  slab: { icon: SquareIcon, label: "Slab" },
};

/**
 * The scrap page the scrap summary sheet links to. Scrap is the only trace kind with no module
 * details sheet, so no other kind's module page is linked from the trace.
 */
export const TRACE_SCRAP_LINK = { href: SCRAP_PATH, label: "Open scrap inventory" };

/**
 * The trace record a table section's row stands for; the row menus read this one map, so a new
 * section gets its Trace item here and nowhere else.
 */
export const TRACE_SECTION_KIND: Partial<Record<RecordSection, TraceRecordMode>> = {
  blocks: "block",
  bookings: "booking",
  lots: "lot",
  pieces: "dressing",
  processing: "processing",
  receiving: "receipt",
  sales: "sale",
  sawing: "sawing",
  slabs: "slab",
};
