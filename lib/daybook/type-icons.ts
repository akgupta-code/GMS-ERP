import {
  CircleDotIcon,
  EllipsisIcon,
  type LucideIcon,
  PackageCheckIcon,
  RulerIcon,
  ShoppingCartIcon,
  TagIcon,
  TruckIcon,
  WrenchIcon,
} from "lucide-react";

const TYPE_ICONS = new Map<string, LucideIcon>([
  ["block_marking", RulerIcon],
  ["block_received", PackageCheckIcon],
  ["purchase", ShoppingCartIcon],
  ["sale_marking", TagIcon],
  ["sale_loading", TruckIcon],
  ["repair_maintenance", WrenchIcon],
  ["other", EllipsisIcon],
]);

/**
 * The icon for an entry type. Each type keeps its own shape; the colour is the theme's text colour, so
 * colour stays reserved for state. A type key added later, with no icon here, gets the fallback.
 */
export function daybookTypeIcon(typeKey: string): LucideIcon {
  return TYPE_ICONS.get(typeKey) ?? CircleDotIcon;
}
