import {
  BLOCKS_PURCHASES_PATH,
  BLOCKS_RECEIVED_PATH,
  LOTS_PATH,
  PIECES_PATH,
  PROCESSING_PATH,
  SAWING_PATH,
  SLABS_PATH,
} from "@/constants/erp-navigation";
import type { FactorySectionId } from "@/lib/factory/data";

/**
 * The route base of each section whose create and edit forms are routes: `<base>/new` and
 * `<base>/<id>/edit`. A section without an entry still opens its form from `?action=` links.
 */
const FORM_ROUTE_PATHS: Partial<Record<FactorySectionId, string>> = {
  blocks: BLOCKS_PURCHASES_PATH,
  lots: LOTS_PATH,
  pieces: PIECES_PATH,
  processing: PROCESSING_PATH,
  receiving: BLOCKS_RECEIVED_PATH,
  sawing: SAWING_PATH,
  slabs: SLABS_PATH,
};

/** The route base a section's forms live under, or undefined while the section still uses entries. */
export function formRoutePathOf(section: FactorySectionId): string | undefined {
  return FORM_ROUTE_PATHS[section];
}
