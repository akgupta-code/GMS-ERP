import type { LucideIcon } from "lucide-react";
import type { WorkspaceSection } from "@/lib/shell/workspace";

/** Every navigation target: the home page, which is not a workspace section, and each workspace section. */
export type ErpNavigationSection = WorkspaceSection | "home";

export interface ErpNavigationGroup {
  adminOnly?: boolean;
  id: string;
  label: string;
}

export interface ErpNavigationItem {
  group: string;
  href: string;
  icon: LucideIcon;
  label: string;
  section: WorkspaceSection;
}

/** The home page's entry: it has no group, stage count or workspace config. */
export interface ErpHomeItem {
  href: string;
  icon: LucideIcon;
  label: string;
  section: "home";
}

export interface ErpNavigation {
  groups: readonly ErpNavigationGroup[];
  home: ErpHomeItem;
  items: readonly ErpNavigationItem[];
}
