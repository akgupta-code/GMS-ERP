import type { PageSize } from "@/lib/factory/data";

export interface SawingMachineUsage {
  /** True while a sawing job references this machine, which locks its name. */
  used: boolean;
}

export interface SawingMachine {
  /** Cost per sq. ft. of output as exact decimal text, so the shared formatter matches. */
  area: string;
  id: string;
  name: string;
  usage: SawingMachineUsage;
  version: number;
}

/** One page of the sawing machine master table: the row's fields and the settled total. */
export interface SawingMachineTablePage {
  rows: SawingMachine[];
  /** Every machine matching the search, across all pages. */
  total: number;
}

export interface SawingMachineTableParams {
  dir: "asc" | "desc" | null;
  page: number;
  pageSize: PageSize;
  q: string;
  /** The sortable columns: the machine's name and its area rate. */
  sort: "name" | "area" | null;
}

export type { SawingMachineEditInput, SawingMachineInput } from "@/lib/validations/sawing-machine";
