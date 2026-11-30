import type { MasterCategory } from "@/lib/masters/master-data";

/** One row of the `/masters` directory counts: the category key and its record count. */
export interface MasterCategoryCount {
  category: MasterCategory;
  count: number;
}
