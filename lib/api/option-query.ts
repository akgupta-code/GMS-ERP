import "server-only";
import type { PagedOptions } from "@/types/paged-options";

/** Picker pages hold this many options unless the request asks for another size. */
export const OPTION_PAGE_SIZE = 20;
/** A larger page is refused: the picker never needs one, and it bounds what a route may read. */
export const MAX_OPTION_PAGE_SIZE = 50;
/** Keeps the offset inside a Postgres integer, so a nonsense page is a 400, not a database error. */
const MAX_PAGE = 100_000;
const MAX_SEARCH_LENGTH = 200;
const PAGE_PATTERN = /^[1-9]\d*$/;
const OPTION_QUERY_KEYS = new Set(["page", "pageSize", "search"]);

/** What a picker route reads off its query string. */
export interface OptionQuery {
  /** 1-based. */
  page: number;
  pageSize: number;
  search: string;
}

/**
 * Parses and validates a picker read's query string: `search`, `page` and `pageSize`, defaulting
 * to the first page of {@link OPTION_PAGE_SIZE} rows. Unknown or repeated keys, a non-positive
 * page, a page size over {@link MAX_OPTION_PAGE_SIZE} and an over-long search are all refused, so
 * a route answers 400 instead of passing them to the database.
 */
export function parseOptionQuery(params: URLSearchParams): OptionQuery | null {
  for (const key of params.keys()) {
    if (!OPTION_QUERY_KEYS.has(key) || params.getAll(key).length > 1) {
      return null;
    }
  }

  const pageText = params.get("page");
  const pageSizeText = params.get("pageSize");
  const page = pageText === null ? 1 : Number(pageText);
  const pageSize = pageSizeText === null ? OPTION_PAGE_SIZE : Number(pageSizeText);
  if (
    (pageText !== null && !PAGE_PATTERN.test(pageText)) ||
    !(Number.isSafeInteger(page) && page <= MAX_PAGE) ||
    (pageSizeText !== null && !PAGE_PATTERN.test(pageSizeText)) ||
    pageSize > MAX_OPTION_PAGE_SIZE
  ) {
    return null;
  }

  const search = (params.get("search") ?? "").trim();
  if (search.length > MAX_SEARCH_LENGTH) {
    return null;
  }

  return { page, pageSize, search };
}

/** The answer a picker route returns: the page's rows and the count the search matches. */
export function optionPage<T>(rows: T[], total: number): PagedOptions<T> {
  return { rows, total };
}
