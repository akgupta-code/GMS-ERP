import type { PageSize } from "@/lib/factory/data";

export interface DressingMachineUsage {
  /** True while a dressed piece cut references this machine, which locks its name. */
  used: boolean;
}

export interface DressingMachine {
  id: string;
  name: string;
  /** Cost per cut as exact decimal text, so the shared formatter matches. */
  rate: string;
  usage: DressingMachineUsage;
  version: number;
}

/** One page of the dressing machine master table: the row's fields and the settled total. */
export interface DressingMachineTablePage {
  rows: DressingMachine[];
  /** Every machine matching the search, across all pages. */
  total: number;
}

export interface DressingMachineTableParams {
  dir: "asc" | "desc" | null;
  page: number;
  pageSize: PageSize;
  q: string;
  /** The sortable columns: the machine's name and its cost per cut. */
  sort: "name" | "rate" | null;
}

export type {
  DressingMachineEditInput,
  DressingMachineInput,
} from "@/lib/validations/dressing-machine";
