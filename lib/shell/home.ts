import { type LucideIcon, PlusIcon, RecycleIcon, TruckIcon } from "lucide-react";
import { DAYBOOK_PATH } from "@/constants/daybook";
import {
  BLOCKS_BASE_PATH,
  BLOCKS_RECEIVED_PATH,
  BOOKINGS_PATH,
  ERP_NAVIGATION,
  HOME_PATH,
  LOTS_PATH,
  PIECES_PATH,
  PROCESSING_PATH,
  SAWING_PATH,
  SCRAP_PATH,
} from "@/constants/erp-navigation";
import type { FactorySectionId } from "@/lib/factory/data";
import { type AccessRole, canCreateRecord, getSectionActionLabel } from "@/lib/shell/access";
import type { WorkspaceSection } from "@/lib/shell/workspace";
import type { HomeAction, HomeGroup } from "@/types/home";
import { getWorkspaceEntryPath } from "@/utils/workspace-route";

interface HomeActionSpec {
  allowed: (role: AccessRole) => boolean;
  icon: LucideIcon;
  id: string;
  label: (role: AccessRole) => string;
  /** The section route the action opens; the action adds `action=new` and `from` to it. */
  path: string;
  primary: boolean;
}

/** A factory section's create action: its label and gate are the ones its own page uses. */
function factoryAction(
  id: string,
  section: FactorySectionId,
  path: string,
  icon: LucideIcon,
  primary = true
): HomeActionSpec {
  return {
    allowed: (role) => canCreateRecord(role, section),
    icon,
    id,
    label: (role) => getSectionActionLabel(role, section),
    path,
    primary,
  };
}

/** The create actions per navigation section, in the sidebar's item keys. */
const HOME_ACTION_SPECS: Partial<Record<WorkspaceSection, readonly HomeActionSpec[]>> = {
  blocks: [
    factoryAction("blocks-purchase", "blocks", BLOCKS_BASE_PATH, PlusIcon),
    factoryAction("blocks-receive", "receiving", BLOCKS_RECEIVED_PATH, TruckIcon, false),
  ],
  bookings: [
    {
      allowed: () => true,
      icon: PlusIcon,
      id: "bookings-new",
      label: () => "New booking",
      path: BOOKINGS_PATH,
      primary: true,
    },
  ],
  daybook: [
    {
      allowed: () => true,
      icon: PlusIcon,
      id: "daybook-new",
      label: () => "New entry",
      path: DAYBOOK_PATH,
      primary: true,
    },
  ],
  lots: [factoryAction("lots-create", "lots", LOTS_PATH, PlusIcon)],
  pieces: [factoryAction("pieces-dress", "pieces", PIECES_PATH, PlusIcon)],
  processing: [factoryAction("processing-log", "processing", PROCESSING_PATH, PlusIcon)],
  sawing: [factoryAction("sawing-new", "sawing", SAWING_PATH, PlusIcon)],
  scrap: [
    {
      allowed: () => true,
      icon: RecycleIcon,
      id: "scrap-record",
      label: () => "Record scrap",
      path: SCRAP_PATH,
      primary: true,
    },
  ],
};

/** The sections whose pending count the home entry shows. The factory sections show none. */
const HOME_COUNT_SECTIONS: readonly WorkspaceSection[] = ["daybook"];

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
        .map(
          (spec): HomeAction => ({
            href: getWorkspaceEntryPath({ action: "new", from: HOME_PATH }, spec.path),
            icon: spec.icon,
            id: spec.id,
            label: spec.label(role),
            primary: spec.primary,
          })
        ),
      count: HOME_COUNT_SECTIONS.includes(item.section) ? counts?.[item.section] : undefined,
      href: item.href,
      icon: item.icon,
      id: item.section,
      label: item.label,
    }));
}
