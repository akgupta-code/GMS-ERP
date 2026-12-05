import type { LucideIcon } from "lucide-react";
import type { WorkspaceSection } from "@/lib/shell/workspace";

interface HomeActionBase {
  icon: LucideIcon;
  id: string;
  label: string;
  /** The section's main create action, as its page styles it; secondary actions are not primary. */
  primary: boolean;
}

/** A create action that opens the section's own form through a workspace entry on its page. */
export interface HomeLinkAction extends HomeActionBase {
  href: string;
  kind: "link";
}

/** A create action whose form opens in a panel on the home page, without navigating away. */
export interface HomeDaybookEntryAction extends HomeActionBase {
  kind: "daybook-entry";
}

export type HomeAction = HomeDaybookEntryAction | HomeLinkAction;

/** A navigation section on the home page: its link and the create actions it offers. */
export interface HomeGroup {
  actions: HomeAction[];
  /** The pending count the entry shows; absent when the entry shows none or the count is unavailable. */
  count?: number;
  href: string;
  icon: LucideIcon;
  id: WorkspaceSection;
  label: string;
}
