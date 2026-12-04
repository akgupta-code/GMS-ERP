import {
  BoxIcon,
  ClipboardListIcon,
  FactoryIcon,
  Grid2X2Icon,
  HandshakeIcon,
  LayersIcon,
  NotebookPenIcon,
  RecycleIcon,
  ScissorsIcon,
  Settings2Icon,
  SparklesIcon,
  WarehouseIcon,
  WorkflowIcon,
} from "lucide-react";
import { ERP_NAVIGATION } from "@/constants/erp-navigation";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import type { ErpNavigationSection } from "@/types/erp-navigation";
import type { StageCounts } from "@/types/stage-counts";
import { pluralNoun } from "@/utils/pluralize";

/** The route a navigation target opens: the home page, or a workspace section's own route. */
export function getNavigationHref(section: ErpNavigationSection): string | undefined {
  if (section === "home") return ERP_NAVIGATION.home.href;
  return ERP_NAVIGATION.items.find((item) => item.section === section)?.href;
}

/** The stage counts keyed by navigation section. The day book's count is `null` for an employee, so it reads as 0. */
export function getSectionCounts(
  stageCounts: StageCounts
): Partial<Record<WorkspaceSection, number>> {
  const { daybook_pending: daybookPending, ...stages } = stageCounts;
  return { ...stages, daybook: daybookPending ?? 0 };
}

export const navigationGroups = [
  { icon: NotebookPenIcon, id: "factory", label: "Factory" },
  { icon: WarehouseIcon, id: "inventory", label: "Intake" },
  { icon: FactoryIcon, id: "production", label: "Production" },
  { icon: HandshakeIcon, id: "sales", label: "Stockyard" },
  { icon: Settings2Icon, id: "admin", label: "Administration" },
  { icon: WorkflowIcon, id: "insights", label: "Insights" },
] as const;

export type NavigationGroup = (typeof navigationGroups)[number]["id"];

const navigationItems = [
  { group: "factory", icon: NotebookPenIcon, section: "daybook" },
  { group: "admin", icon: Settings2Icon, section: "masters" },
  { group: "inventory", icon: BoxIcon, section: "blocks" },
  { group: "production", icon: ScissorsIcon, section: "pieces" },
  { group: "production", icon: FactoryIcon, section: "sawing" },
  { group: "production", icon: SparklesIcon, section: "processing" },
  { group: "insights", icon: WorkflowIcon, section: "trace" },
  { group: "sales", icon: LayersIcon, section: "lots" },
  { group: "sales", icon: ClipboardListIcon, section: "bookings" },
  { group: "sales", icon: HandshakeIcon, section: "sales" },
  { group: "sales", icon: Grid2X2Icon, section: "slabs" },
  { group: "sales", icon: RecycleIcon, section: "scrap" },
] as const satisfies ReadonlyArray<{
  section: WorkspaceSection;
  group: NavigationGroup;
  icon: typeof BoxIcon;
}>;

export function getNavigationGroup(section: WorkspaceSection): NavigationGroup {
  return navigationItems.find((item) => item.section === section)?.group ?? "inventory";
}

export function getNavigationCountLabel(section: WorkspaceSection, count: number): string {
  const descriptions: Record<WorkspaceSection, [singular: string, plural: string]> = {
    blocks: ["block awaiting receipt at the factory", "blocks awaiting receipt at the factory"],
    bookings: ["active sale booking", "active sale bookings"],
    daybook: ["pending day book entry", "pending day book entries"],
    dispatches: ["booking awaiting dispatch", "bookings awaiting dispatch"],
    lots: ["inventory slab awaiting sale", "inventory slabs awaiting sale"],
    masters: ["master record", "master records"],
    pieces: ["dressed piece awaiting sawing", "dressed pieces awaiting sawing"],
    processing: [
      "slab awaiting further processing or lot allocation",
      "slabs awaiting further processing or lot allocation",
    ],
    receiving: ["block awaiting dressing", "blocks awaiting dressing"],
    sales: ["item awaiting a next step", "items awaiting a next step"],
    sawing: ["sawn slab awaiting processing", "sawn slabs awaiting processing"],
    scrap: ["slab in Scrap Inventory", "slabs in Scrap Inventory"],
    slabs: ["item awaiting a next step", "items awaiting a next step"],
    trace: ["traced block", "traced blocks"],
  };
  const [singular, plural] = descriptions[section];
  return `${count} ${pluralNoun(count, singular, plural)}`;
}

/** The short unit a navigation count is counted in, e.g. slabs for Inventory. */
export function getNavigationCountUnit(section: WorkspaceSection, count: number): string {
  // A unit given as a pair has an irregular plural; a single word takes the regular `s`.
  const units: Record<WorkspaceSection, string | readonly [singular: string, plural: string]> = {
    blocks: "block",
    bookings: "booking",
    daybook: ["entry", "entries"],
    dispatches: "booking",
    lots: "slab",
    masters: "record",
    pieces: "piece",
    processing: "slab",
    receiving: "block",
    sales: "item",
    sawing: "slab",
    scrap: "slab",
    slabs: "slab",
    trace: "block",
  };
  const unit = units[section];
  return typeof unit === "string" ? pluralNoun(count, unit) : pluralNoun(count, unit[0], unit[1]);
}

export function filterNavigationItems<T extends { group: string; label: string }>(
  search: string,
  group: string | "all",
  items: readonly T[]
): T[] {
  const query = search.trim().toLowerCase();
  return items.filter(
    (item) => (group === "all" || item.group === group) && item.label.toLowerCase().includes(query)
  );
}
