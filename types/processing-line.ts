import type { PageSize } from "@/lib/factory/data";

export interface ProcessingLineUsage {
  /** True while a processing entry references this line, which locks its name. */
  used: boolean;
}

export interface ProcessingLine {
  id: string;
  name: string;
  usage: ProcessingLineUsage;
  version: number;
}

/** One page of the processing line master table: the row's fields and the settled total. */
export interface ProcessingLineTablePage {
  rows: ProcessingLine[];
  /** Every line matching the search, across all pages. */
  total: number;
}

export interface ProcessingLineTableParams {
  dir: "asc" | "desc" | null;
  page: number;
  pageSize: PageSize;
  q: string;
  /** The only sortable column: the line's name. */
  sort: "name" | null;
}

export type { ProcessingLineInput } from "@/lib/validations/processing-line";
