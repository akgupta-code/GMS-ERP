import {
  BoxIcon,
  ClipboardListIcon,
  FactoryIcon,
  Grid2X2Icon,
  HandshakeIcon,
  HouseIcon,
  LayersIcon,
  NotebookPenIcon,
  RecycleIcon,
  ScissorsIcon,
  Settings2Icon,
  SparklesIcon,
  TruckIcon,
  WorkflowIcon,
} from "lucide-react";
import { DAYBOOK_PATH } from "@/constants/daybook";
import type { MasterCategory } from "@/lib/masters/master-data";
import type { ErpNavigation } from "@/types/erp-navigation";

export const BLOCKS_BASE_PATH = "/blocks";

export const HOME_PATH = "/home";

export const BLOCKS_PURCHASES_PATH = "/blocks/purchases";

export const BLOCKS_RECEIVED_PATH = "/blocks/received";

export const BOOKINGS_PATH = "/bookings";

export const LOTS_PATH = "/lots";

export const MASTERS_BASE_PATH = "/masters";

export const PIECES_PATH = "/pieces";

export const PROCESSING_PATH = "/processing";

export const SALES_PATH = "/sales";

export const SAWING_PATH = "/sawing";

export const SCRAP_PATH = "/scrap";

export const SLABS_PATH = "/slabs";

export const TRACE_PATH = "/trace";

/** Lists only the modules that are wired to Supabase. */
export const ERP_NAVIGATION: ErpNavigation = {
  groups: [
    { id: "factory", label: "Factory" },
    { id: "inventory", label: "Intake" },
    { id: "production", label: "Production" },
    { id: "sales", label: "Stockyard" },
    { adminOnly: true, id: "admin", label: "Administration" },
    { adminOnly: true, id: "insights", label: "Insights" },
  ],
  home: { href: HOME_PATH, icon: HouseIcon, label: "Home", section: "home" },
  items: [
    {
      group: "factory",
      href: DAYBOOK_PATH,
      icon: NotebookPenIcon,
      label: "Day book",
      section: "daybook",
    },
    {
      group: "inventory",
      href: BLOCKS_BASE_PATH,
      icon: BoxIcon,
      label: "Blocks",
      section: "blocks",
    },
    {
      group: "production",
      href: PIECES_PATH,
      icon: ScissorsIcon,
      label: "Dressing",
      section: "pieces",
    },
    {
      group: "production",
      href: SAWING_PATH,
      icon: FactoryIcon,
      label: "Sawing",
      section: "sawing",
    },
    {
      group: "production",
      href: PROCESSING_PATH,
      icon: SparklesIcon,
      label: "Processing",
      section: "processing",
    },
    {
      group: "sales",
      href: LOTS_PATH,
      icon: LayersIcon,
      label: "Inventory",
      section: "lots",
    },
    {
      group: "sales",
      href: BOOKINGS_PATH,
      icon: ClipboardListIcon,
      label: "Sale Bookings",
      section: "bookings",
    },
    {
      group: "sales",
      href: SALES_PATH,
      icon: HandshakeIcon,
      label: "Sales",
      section: "sales",
    },
    {
      group: "sales",
      href: SLABS_PATH,
      icon: Grid2X2Icon,
      label: "Slab Register",
      section: "slabs",
    },
    {
      group: "sales",
      href: SCRAP_PATH,
      icon: RecycleIcon,
      label: "Scrap Inventory",
      section: "scrap",
    },
    {
      group: "admin",
      href: MASTERS_BASE_PATH,
      icon: Settings2Icon,
      label: "Master Data",
      section: "masters",
    },
    {
      group: "insights",
      href: TRACE_PATH,
      icon: WorkflowIcon,
      label: "Trace",
      section: "trace",
    },
  ],
};

export const MASTER_CATEGORIES = [
  "quarries",
  "carriers",
  "transport",
  "dressing",
  "sawing",
  "power",
  "processing",
  "stock",
  "customers",
  "contractors",
] as const satisfies readonly MasterCategory[];

/** The block strip: overview, purchases and receipts. */
export const BLOCK_LINKS = [
  { href: BLOCKS_BASE_PATH, label: "Blocks" },
  { href: BLOCKS_PURCHASES_PATH, label: "Purchases" },
  { href: BLOCKS_RECEIVED_PATH, label: "Received" },
] as const;

/** The overview's record-page links. */
export const BLOCK_RECORD_LINKS = [
  { href: BLOCKS_PURCHASES_PATH, icon: ClipboardListIcon, label: "View all purchases" },
  { href: BLOCKS_RECEIVED_PATH, icon: TruckIcon, label: "View received blocks" },
] as const;
