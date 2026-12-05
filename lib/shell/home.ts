import { type LucideIcon, PlusIcon, RecycleIcon, TruckIcon } from "lucide-react";
import { BOOKINGS_PATH, ERP_NAVIGATION, HOME_PATH, SCRAP_PATH } from "@/constants/erp-navigation";
import type { FactorySectionId } from "@/lib/factory/data";
import { type AccessRole, canCreateRecord, getSectionActionLabel } from "@/lib/shell/access";
import { formRoutePathOf } from "@/lib/shell/form-routes";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import type { HomeAction, HomeGroup } from "@/types/home";
import { getFormRoutePath } from "@/utils/form-route";

interface HomeActionSpec {
  allowed: (role: AccessRole) => boolean;
  icon: LucideIcon;
  id: string;
  /** Opens the day book's New entry panel on the home page instead of navigating to a route. */
  kind?: "daybook-entry";
  label: (role: AccessRole) => string;
  primary: boolean;
  /** The route base the action opens (`<routePath>/new`); an action without one is not offered. */
  routePath?: string;
}

/** A factory section's create action: its label and gate are the ones its own page uses. */
function factoryAction(
  id: string,
  section: FactorySectionId,
  icon: LucideIcon,
  primary = true
): HomeActionSpec {
  return {
    allowed: (role) => canCreateRecord(role, section),
    icon,
    id,
    label: (role) => getSectionActionLabel(role, section),
    primary,
    routePath: formRoutePathOf(section),
  };
}

/** The create actions per navigation section, in the sidebar's item keys. */
const HOME_ACTION_SPECS: Partial<Record<WorkspaceSection, readonly HomeActionSpec[]>> = {
  blocks: [
    factoryAction("blocks-purchase", "blocks", PlusIcon),
    factoryAction("blocks-receive", "receiving", TruckIcon, false),
  ],
  bookings: [
    {
      allowed: () => true,
      icon: PlusIcon,
      id: "bookings-new",
      label: () => "New booking",
      primary: true,
      routePath: BOOKINGS_PATH,
    },
  ],
  daybook: [
    {
      allowed: () => true,
      icon: PlusIcon,
      id: "daybook-new",
      kind: "daybook-entry",
      label: () => "New entry",
      primary: true,
    },
  ],
  lots: [factoryAction("lots-create", "lots", PlusIcon)],
  pieces: [factoryAction("pieces-dress", "pieces", PlusIcon)],
  processing: [factoryAction("processing-log", "processing", PlusIcon)],
  sawing: [factoryAction("sawing-new", "sawing", PlusIcon)],
  scrap: [
    {
      allowed: () => true,
      icon: RecycleIcon,
      id: "scrap-record",
      label: () => "Record scrap",
      primary: true,
      routePath: SCRAP_PATH,
    },
  ],
};

/** The sections whose pending count the home entry shows. The factory sections show none. */
const HOME_COUNT_SECTIONS: readonly WorkspaceSection[] = ["daybook"];

/** The home action a spec offers; null for a link whose section has no route. */
function homeAction(role: AccessRole, spec: HomeActionSpec): HomeAction | null {
  const base = { icon: spec.icon, id: spec.id, label: spec.label(role), primary: spec.primary };
  if (spec.kind === "daybook-entry") return { ...base, kind: "daybook-entry" };
  if (spec.routePath === undefined) return null;
  return {
    ...base,
    href: getFormRoutePath(spec.routePath, { from: HOME_PATH, mode: "new" }),
    kind: "link",
  };
}

/**
 * The home page's sections in the sidebar's order, each with the create actions its role may use.
 * A group the role cannot see in the navigation is left out. `counts` is absent while the stage
 * counts load or fail, so no entry shows a count then.
 */
export function getHomeGroups(
  role: AccessRole,
  counts?: Partial<Record<WorkspaceSection, number>>
): HomeGroup[] {
  return ERP_NAVIGATION.groups
    .filter((group) => !group.adminOnly || role === "admin")
    .flatMap((group) => ERP_NAVIGATION.items.filter((item) => item.group === group.id))
    .map((item) => ({
      actions: (HOME_ACTION_SPECS[item.section] ?? [])
        .filter((spec) => spec.allowed(role))
        .map((spec) => homeAction(role, spec))
        .filter((action): action is HomeAction => action !== null),
      count: HOME_COUNT_SECTIONS.includes(item.section) ? counts?.[item.section] : undefined,
      href: item.href,
      icon: item.icon,
      id: item.section,
      label: item.label,
    }));
}
