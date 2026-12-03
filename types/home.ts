import type { LucideIcon } from "lucide-react";

/** A create action on the home page. Its href opens the section's own form through a workspace entry. */
export interface HomeAction {
  href: string;
  icon: LucideIcon;
  id: string;
  label: string;
  /** The section's main create action, as its page styles it; secondary actions are not primary. */
  primary: boolean;
}

/** A navigation section on the home page: its link and the create actions it offers. */
export interface HomeGroup {
  actions: HomeAction[];
  href: string;
  icon: LucideIcon;
  id: string;
  label: string;
}
