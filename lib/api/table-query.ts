import "server-only";
import { z } from "zod";
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, type PageSize } from "@/lib/factory/data";

const DATE_VALUE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_PATTERN = /^[1-9]\d*$/;
/** Keeps the offset inside a Postgres integer, so a nonsense page is a 400, not a database error. */
const MAX_PAGE = 1_000_000;
const MAX_SEARCH_LENGTH = 200;
const MAX_FACET_VALUE_LENGTH = 200;
const MAX_RANGE_VALUE_LENGTH = 40;
const NUMERIC_VALUE_PATTERN = /^\d+(\.\d+)?$/;

/** The query parameters one table read accepts; everything not listed is refused. */
export interface TableQuerySpec {
  dateRange?: boolean;
  /** Facet parameters, each of which may repeat (`?quarry=a&quarry=b`). */
  facets: readonly string[];
  /** Allow `page` and `pageSize`. */
  paged?: boolean;
  /** Single-valued numeric range parameters (`?lengthMin=76.5`). */
  ranges?: readonly string[];
  /** Allow `q`. */
  search?: boolean;
  /** Sort keys the table offers. */
  sorts: readonly string[];
}

export interface TableQuery {
  /** `dir` is set exactly when `sort` is. */
  dir: "asc" | "desc" | null;
  facets: Record<string, string[]>;
  from: string | null;
  page: number;
  pageSize: PageSize;
  q: string;
  /** A bound the request left out is null; a bound is a validated decimal string. */
  ranges: Record<string, string | null>;
  sort: string | null;
  to: string | null;
}

function parsePage(text: string | null): number | null {
  if (text === null) {
    return 1;
  }
  if (!PAGE_PATTERN.test(text)) {
    return null;
  }
  const page = Number(text);
  return Number.isSafeInteger(page) && page <= MAX_PAGE ? page : null;
}

function parsePageSize(text: string | null): PageSize | null {
  if (text === null) {
    return DEFAULT_PAGE_SIZE;
  }
  const value = Number(text);
  return String(value) === text && PAGE_SIZE_OPTIONS.includes(value as PageSize)
    ? (value as PageSize)
    : null;
}

/** `undefined` is an invalid date; `null` is an absent one. */
function parseDate(text: string | null): string | null | undefined {
  if (text === null) {
    return null;
  }
  return DATE_VALUE_PATTERN.test(text) && z.iso.date().safeParse(text).success ? text : undefined;
}

function allowedKeys(spec: TableQuerySpec): Set<string> {
  const allowed = new Set<string>(spec.facets);
  for (const key of spec.ranges ?? []) {
    allowed.add(key);
  }
  if (spec.sorts.length > 0) {
    allowed.add("dir");
    allowed.add("sort");
  }
  if (spec.paged) {
    allowed.add("page");
    allowed.add("pageSize");
  }
  if (spec.search) {
    allowed.add("q");
  }
  if (spec.dateRange) {
    allowed.add("from");
    allowed.add("to");
  }
  return allowed;
}

function hasRepeatedSingleValue(
  params: URLSearchParams,
  allowed: Set<string>,
  facetKeys: Set<string>
): boolean {
  for (const key of allowed) {
    if (!facetKeys.has(key) && params.getAll(key).length > 1) {
      return true;
    }
  }
  return false;
}

function parseSort(
  params: URLSearchParams,
  sorts: readonly string[]
): Pick<TableQuery, "dir" | "sort"> | null {
  const sort = params.get("sort");
  const dir = params.get("dir");
  if ((sort === null) !== (dir === null)) {
    return null;
  }
  if (sort !== null && !sorts.includes(sort)) {
    return null;
  }
  if (dir !== null && dir !== "asc" && dir !== "desc") {
    return null;
  }
  return { dir, sort };
}

function parseFacets(
  params: URLSearchParams,
  keys: readonly string[]
): Record<string, string[]> | null {
  const facets: Record<string, string[]> = {};
  for (const key of keys) {
    const values = params.getAll(key);
    if (values.some((value) => value === "" || value.length > MAX_FACET_VALUE_LENGTH)) {
      return null;
    }
    facets[key] = values;
  }
  return facets;
}

/**
 * A bound the request left out is null, so the caller can pass it straight through. A present
 * bound must be a plain decimal, the shape the filter sheet writes.
 */
function parseRanges(
  params: URLSearchParams,
  keys: readonly string[]
): Record<string, string | null> | null {
  const ranges: Record<string, string | null> = {};
  for (const key of keys) {
    const value = params.get(key);
    if (
      value !== null &&
      (value.length > MAX_RANGE_VALUE_LENGTH || !NUMERIC_VALUE_PATTERN.test(value))
    ) {
      return null;
    }
    ranges[key] = value;
  }
  return ranges;
}

/**
 * Parses and validates a table read's query string against the table's own allowlist. Unknown
 * keys, duplicated single-value keys and out-of-range values are all refused, so a route answers
 * 400 instead of passing them to the database.
 */
export function parseTableQuery(params: URLSearchParams, spec: TableQuerySpec): TableQuery | null {
  const allowed = allowedKeys(spec);
  const facetKeys = new Set(spec.facets);
  for (const key of params.keys()) {
    if (!allowed.has(key)) {
      return null;
    }
  }
  if (hasRepeatedSingleValue(params, allowed, facetKeys)) {
    return null;
  }

  const page = parsePage(params.get("page"));
  const pageSize = parsePageSize(params.get("pageSize"));
  if (page === null || pageSize === null) {
    return null;
  }
  const q = (params.get("q") ?? "").trim();
  if (q.length > MAX_SEARCH_LENGTH) {
    return null;
  }
  const from = parseDate(params.get("from"));
  const to = parseDate(params.get("to"));
  if (from === undefined || to === undefined) {
    return null;
  }
  const sort = parseSort(params, spec.sorts);
  const facets = parseFacets(params, spec.facets);
  const ranges = parseRanges(params, spec.ranges ?? []);
  if (sort === null || facets === null || ranges === null) {
    return null;
  }

  return { facets, from, page, pageSize, q, ranges, to, ...sort };
}
