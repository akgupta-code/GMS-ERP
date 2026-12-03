import type { ErpNavigationSection } from "@/types/erp-navigation";

/** The bottom bar's shortcuts before the More menu, in order. */
export const MOBILE_NAVIGATION_SECTIONS = [
  "home",
  "processing",
  "lots",
] as const satisfies readonly ErpNavigationSection[];
