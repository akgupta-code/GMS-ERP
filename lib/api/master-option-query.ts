import "server-only";
import { z } from "zod";
import type { MasterOptionKind } from "@/types/master-option";

/** The kinds `search_master_options` serves; anything else is a 400, not a database call. */
const MASTER_OPTION_KINDS: readonly MasterOptionKind[] = [
  "quarry",
  "colour",
  "carrier",
  "dressing",
  "sawing",
  "processing",
  "consumable",
  "customer",
];

export const DEFAULT_MASTER_OPTION_PAGE_SIZE = 20;
export const MAX_MASTER_OPTION_PAGE_SIZE = 50;
/** Keeps the offset inside a Postgres integer, so a nonsense page is a 400, not a database error. */
const MAX_PAGE = 1_000_000;
const MAX_SEARCH_LENGTH = 200;
const MAX_TYPE_LENGTH = 200;
const MAX_EXCLUDE = 200;
const PAGE_PATTERN = /^[1-9]\d*$/;

/** One master option search: the kind from the path and the filters from the query string. */
export interface MasterOptionQuery {
  exclude: string[];
  kind: MasterOptionKind;
  page: number;
  pageSize: number;
  q: string;
  quarry: string | null;
  type: string | null;
}

const ALLOWED_KEYS = new Set(["page", "pageSize", "q", "type", "quarry", "exclude"]);

function parseKind(text: string): MasterOptionKind | null {
  return MASTER_OPTION_KINDS.find((kind) => kind === text) ?? null;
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

function parsePageSize(text: string | null): number | null {
  if (text === null) {
    return DEFAULT_MASTER_OPTION_PAGE_SIZE;
  }
  const value = Number(text);
  return String(value) === text && value >= 1 && value <= MAX_MASTER_OPTION_PAGE_SIZE
    ? value
    : null;
}

/** An empty parameter is an absent filter; a present one must be a uuid. */
function parseUuid(text: string | null): string | null | undefined {
  if (text === null || text === "") {
    return null;
  }
  return z.uuid().safeParse(text).success ? text : undefined;
}

/** Every `exclude` value, deduplicated; a repeated or malformed id is a 400. */
function parseExclude(params: URLSearchParams): string[] | null {
  const values = params.getAll("exclude");
  if (values.length > MAX_EXCLUDE) {
    return null;
  }
  const excluded = new Set<string>();
  for (const value of values) {
    if (!z.uuid().safeParse(value).success) {
      return null;
    }
    excluded.add(value);
  }
  return [...excluded];
}

/**
 * Parses and validates one master option search against the same allowlist the database enforces.
 * Unknown keys, duplicated single-value keys, an unknown kind and out-of-range values are all
 * refused, so the route answers 400 instead of passing them to the read.
 */
export function parseMasterOptionQuery(
  params: URLSearchParams,
  kindText: string
): MasterOptionQuery | null {
  const kind = parseKind(kindText);
  if (kind === null) {
    return null;
  }
  for (const key of params.keys()) {
    if (!ALLOWED_KEYS.has(key)) {
      return null;
    }
  }
  for (const key of ALLOWED_KEYS) {
    if (key !== "exclude" && params.getAll(key).length > 1) {
      return null;
    }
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
  const typeText = (params.get("type") ?? "").trim();
  if (typeText.length > MAX_TYPE_LENGTH) {
    return null;
  }
  const quarry = parseUuid(params.get("quarry"));
  const exclude = parseExclude(params);
  if (quarry === undefined || exclude === null) {
    return null;
  }
  // The colour kind names the quarry whose colours it lists; a colour search without one is a 400.
  if (kind === "colour" && quarry === null) {
    return null;
  }

  return { exclude, kind, page, pageSize, q, quarry, type: typeText || null };
}
