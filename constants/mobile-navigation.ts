import type { WorkspaceSection } from "@/lib/shell/workspace";

export const MOBILE_NAVIGATION_SECTIONS = [
  "sawing",
  "processing",
  "lots",
] as const satisfies readonly WorkspaceSection[];
