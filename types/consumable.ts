import type { ConsumableType } from "@/constants/consumables";
import type { PageSize } from "@/lib/factory/data";

export interface ConsumableUsage {
  /**
   * True while a processing entry line references this consumable, which locks its name,
   * type and work unit. The rate stays editable.
   */
  used: boolean;
}

export interface Consumable {
  id: string;
  name: string;
  /** Cost per sq. ft. of processed area as exact decimal text. */
  rate: string;
  type: ConsumableType;
  unit: string;
  usage: ConsumableUsage;
  version: number;
}

/** One page of the consumable master table: the row's fields and the settled total. */
export interface ConsumableTablePage {
  rows: Consumable[];
  /** Every consumable matching the search, across all pages. */
  total: number;
}

export interface ConsumableTableParams {
  dir: "asc" | "desc" | null;
  page: number;
  pageSize: PageSize;
  q: string;
  /** The sortable columns: the type, name, work unit and rate. */
  sort: "type" | "name" | "unit" | "rate" | null;
}

export type { ConsumableEditInput, ConsumableInput } from "@/lib/validations/consumable";
