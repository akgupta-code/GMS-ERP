import type { LucideIcon } from "lucide-react";
import type { WorkspaceSection } from "@/lib/shell/workspace";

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

export interface ErpNavigation {
  groups: readonly ErpNavigationGroup[];
  items: readonly ErpNavigationItem[];
}
