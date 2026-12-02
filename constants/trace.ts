import {
  BoxIcon,
  ClipboardListIcon,
  FactoryIcon,
  HandshakeIcon,
  LayersIcon,
  type LucideIcon,
  PackageOpenIcon,
  RecycleIcon,
  ScissorsIcon,
  SparklesIcon,
  TruckIcon,
} from "lucide-react";
import {
  BLOCKS_PURCHASES_PATH,
  BLOCKS_RECEIVED_PATH,
  BOOKINGS_PATH,
  LOTS_PATH,
  PIECES_PATH,
  PROCESSING_PATH,
  SALES_PATH,
  SAWING_PATH,
  SCRAP_PATH,
} from "@/constants/erp-navigation";
import type { TraceNode, TraceNodeKind } from "@/types/trace";

/** The small kind mark and label a node card and its sheet use. */
export const TRACE_KIND_APPEARANCE: Record<TraceNodeKind, { icon: LucideIcon; label: string }> = {
  available: { icon: PackageOpenIcon, label: "Available" },
  block: { icon: BoxIcon, label: "Block" },
  booking: { icon: ClipboardListIcon, label: "Booking" },
  lot: { icon: LayersIcon, label: "Lot" },
  piece: { icon: ScissorsIcon, label: "Piece" },
  processing: { icon: SparklesIcon, label: "Processing" },
  receipt: { icon: TruckIcon, label: "Receipt" },
  sale: { icon: HandshakeIcon, label: "Sale" },
  sawing: { icon: FactoryIcon, label: "Sawing" },
  scrap: { icon: RecycleIcon, label: "Scrap" },
};

/** The module page a node's record lives on. */
export const TRACE_KIND_HREF: Record<TraceNodeKind, { href: string; label: string }> = {
  available: { href: LOTS_PATH, label: "Open inventory" },
  block: { href: BLOCKS_PURCHASES_PATH, label: "Open purchases" },
  booking: { href: BOOKINGS_PATH, label: "Open bookings" },
  lot: { href: LOTS_PATH, label: "Open inventory" },
  piece: { href: PIECES_PATH, label: "Open dressing" },
  processing: { href: PROCESSING_PATH, label: "Open processing" },
  receipt: { href: BLOCKS_RECEIVED_PATH, label: "Open received blocks" },
  sale: { href: SALES_PATH, label: "Open sales" },
  sawing: { href: SAWING_PATH, label: "Open sawing" },
  scrap: { href: SCRAP_PATH, label: "Open scrap inventory" },
};

/** The module page for a node, filtered by the `q` search the graph supplies. */
export function traceNodeHref(node: TraceNode): string {
  const target = TRACE_KIND_HREF[node.kind];
  return node.query === null ? target.href : `${target.href}?q=${encodeURIComponent(node.query)}`;
}
