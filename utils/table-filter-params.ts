import { RECORD_FACET_LABELS } from "@/constants/record-filters";
import { INITIAL_TABLE_FILTERS } from "@/constants/record-table";
import type { RecordFacetKey } from "@/types/record-filters";
import type { TableFilters } from "@/types/record-table";

/** The non-facet keys a table's filters use; facet keys keep their own names. */
const FILTER_PARAM_KEYS = [
  "q",
  "status",
  "from",
  "to",
  "lengthMin",
  "lengthMax",
  "heightMin",
  "heightMax",
  "page",
] as const;

const FACET_PARAM_KEYS = Object.keys(RECORD_FACET_LABELS) as RecordFacetKey[];

const DIMENSION_PARAM_KEYS = ["lengthMin", "lengthMax", "heightMin", "heightMax"] as const;

const DATE_PARAM_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DIMENSION_PARAM_PATTERN = /^\d+(?:\.\d+)?$/;
const PAGE_PARAM_PATTERN = /^[1-9]\d*$/;

export interface TableFilterParamOptions {
  /** The facet keys this table accepts. Admin-only facets must already be excluded. */
  facets?: readonly RecordFacetKey[];
  /** Namespace for a page with more than one filtered table; every key is prefixed. */
  prefix?: string;
  /** The statuses this table accepts; an unknown status falls back to the default. */
  statuses?: readonly string[];
}

function isDateParam(value: string): boolean {
  if (!DATE_PARAM_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isDimensionParam(value: string): boolean {
  return DIMENSION_PARAM_PATTERN.test(value) && Number.isFinite(Number(value));
}

function appendFacetParams(
  target: URLSearchParams,
  key: string,
  values: readonly string[] | undefined
) {
  for (const value of values ?? []) {
    if (value) target.append(key, value);
  }
}

/**
 * The filters a table's query string names, with every value validated: unknown keys, facets the
 * section does not carry, unknown statuses and malformed numbers or dates are ignored.
 */
export function parseTableFilterParams(
  params: URLSearchParams,
  {
    facets = [],
    prefix = "",
    statuses = [INITIAL_TABLE_FILTERS.status],
  }: TableFilterParamOptions = {}
): Partial<TableFilters> {
  const read = (key: string) => params.get(`${prefix}${key}`);
  const parsed: Partial<TableFilters> = {};
  const search = read("q");
  if (search) parsed.search = search;
  const status = read("status");
  if (status && statuses.includes(status)) parsed.status = status;
  const from = read("from");
  if (from && isDateParam(from)) parsed.from = from;
  const to = read("to");
  if (to && isDateParam(to)) parsed.to = to;
  for (const key of DIMENSION_PARAM_KEYS) {
    const value = read(key);
    if (value && isDimensionParam(value)) parsed[key] = value;
  }
  const page = read("page");
  if (page && PAGE_PARAM_PATTERN.test(page)) {
    const parsedPage = Number.parseInt(page, 10);
    if (parsedPage > 1) parsed.page = parsedPage;
  }
  const facetValues: Partial<Record<RecordFacetKey, string[]>> = {};
  for (const key of facets) {
    const values = params.getAll(`${prefix}${key}`).filter((value) => value.length > 0);
    if (values.length > 0) facetValues[key] = [...new Set(values)];
  }
  if (Object.keys(facetValues).length > 0) parsed.facets = facetValues;
  return parsed;
}

/**
 * `base` with this table's filter params replaced by `filters`: defaults are omitted, every other
 * param (another table's namespace, a workspace entry) is kept, and values are encoded by
 * `URLSearchParams` so commas, spaces and unicode round-trip.
 */
export function applyTableFilterParams(
  base: URLSearchParams,
  filters: TableFilters,
  {
    facets = [],
    prefix = "",
    statuses = [INITIAL_TABLE_FILTERS.status],
  }: TableFilterParamOptions = {}
): URLSearchParams {
  const next = new URLSearchParams(base);
  for (const key of FILTER_PARAM_KEYS) next.delete(`${prefix}${key}`);
  for (const key of FACET_PARAM_KEYS) next.delete(`${prefix}${key}`);
  const set = (key: string, value: string) => next.set(`${prefix}${key}`, value);
  if (filters.search) set("q", filters.search);
  if (
    filters.status &&
    filters.status !== INITIAL_TABLE_FILTERS.status &&
    statuses.includes(filters.status)
  ) {
    set("status", filters.status);
  }
  if (filters.from && isDateParam(filters.from)) set("from", filters.from);
  if (filters.to && isDateParam(filters.to)) set("to", filters.to);
  for (const key of DIMENSION_PARAM_KEYS) {
    const value = filters[key];
    if (value && isDimensionParam(value)) set(key, value);
  }
  if (filters.page > 1) set("page", String(filters.page));
  for (const key of facets) {
    appendFacetParams(next, `${prefix}${key}`, filters.facets?.[key]);
  }
  return next;
}

/** A canonical query string for the filters alone, to tell a real URL change from its encoding. */
export function getTableFilterParamSignature(
  filters: TableFilters,
  options: TableFilterParamOptions = {}
): string {
  return applyTableFilterParams(new URLSearchParams(), filters, options).toString();
}
