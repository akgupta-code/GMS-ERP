import type { ZodType } from "zod";
import {
  DAYBOOK_ALL_FILTER,
  DAYBOOK_FEED_PARAMS,
  DAYBOOK_HISTORY_PARAMS,
} from "@/constants/daybook";
import {
  daybookAttentionSchema,
  daybookFeedQuerySchema,
  daybookHistoryQuerySchema,
} from "@/lib/validations/daybook";
import type { DaybookAttention, DaybookFeedFilters } from "@/types/daybook";

// The API's own rules, so a URL value is kept exactly when the API would accept it.
const FEED = daybookFeedQuerySchema.shape;
const HISTORY = daybookHistoryQuerySchema.shape;

/** History's search, filters and page. An unset choice holds `all` or an empty string. */
export interface DaybookHistoryUrlState {
  authorId: string;
  /** The entry-date range, `YYYY-MM-DD` or empty. */
  from: string;
  page: number;
  search: string;
  to: string;
  typeKey: string;
}

/** The value a param holds when the schema accepts it, or null when it is absent, empty or invalid. */
function readParam(schema: ZodType, value: string | null): string | null {
  if (value === null) return null;
  const parsed = schema.safeParse(value);
  return parsed.success && typeof parsed.data === "string" && parsed.data !== ""
    ? parsed.data
    : null;
}

function setParam(target: URLSearchParams, key: string, schema: ZodType, value: string): void {
  const valid = readParam(schema, value);
  if (valid !== null) target.set(key, valid);
}

function deleteParams(target: URLSearchParams, keys: Record<string, string>): void {
  for (const key of Object.values(keys)) target.delete(key);
}

function parseAttention(value: string | null): DaybookAttention | null {
  const parsed = daybookAttentionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * The feed's search and filters from the URL. Invalid values are ignored, and `attention` is read
 * only for an administrator: the API refuses it for anyone else.
 */
export function parseDaybookFeedParams(
  params: URLSearchParams,
  isAdmin: boolean
): DaybookFeedFilters {
  const type = readParam(FEED.type, params.get(DAYBOOK_FEED_PARAMS.type));
  return {
    attention: isAdmin ? parseAttention(params.get(DAYBOOK_FEED_PARAMS.attention)) : null,
    authorId: readParam(FEED.author, params.get(DAYBOOK_FEED_PARAMS.author)),
    onOrBefore: readParam(FEED.onOrBefore, params.get(DAYBOOK_FEED_PARAMS.onOrBefore)),
    search: readParam(FEED.q, params.get(DAYBOOK_FEED_PARAMS.search)) ?? "",
    // `all` is the panel's "All types", never a type, so a link that names it means no filter.
    typeKey: type === DAYBOOK_ALL_FILTER ? null : type,
  };
}

/**
 * `base` with the feed's keys replaced by `value`. Other keys stay, so the workspace's `entry`,
 * `action` and `from` survive. `attention` is written only for an administrator.
 */
export function writeDaybookFeedParams(
  base: URLSearchParams,
  value: DaybookFeedFilters,
  isAdmin: boolean
): URLSearchParams {
  const next = new URLSearchParams(base);
  deleteParams(next, DAYBOOK_FEED_PARAMS);
  setParam(next, DAYBOOK_FEED_PARAMS.search, FEED.q, value.search);
  if (value.typeKey !== null) setParam(next, DAYBOOK_FEED_PARAMS.type, FEED.type, value.typeKey);
  if (value.authorId !== null) {
    setParam(next, DAYBOOK_FEED_PARAMS.author, FEED.author, value.authorId);
  }
  if (value.onOrBefore !== null) {
    setParam(next, DAYBOOK_FEED_PARAMS.onOrBefore, FEED.onOrBefore, value.onOrBefore);
  }
  if (isAdmin && value.attention !== null) {
    setParam(next, DAYBOOK_FEED_PARAMS.attention, daybookAttentionSchema, value.attention);
  }
  return next;
}

/** History's search, filters and page from the URL. Invalid values fall back to the defaults. */
export function parseDaybookHistoryParams(params: URLSearchParams): DaybookHistoryUrlState {
  const page = HISTORY.page.safeParse(params.get(DAYBOOK_HISTORY_PARAMS.page));
  return {
    authorId:
      readParam(HISTORY.author, params.get(DAYBOOK_HISTORY_PARAMS.author)) ?? DAYBOOK_ALL_FILTER,
    from: readParam(HISTORY.from, params.get(DAYBOOK_HISTORY_PARAMS.from)) ?? "",
    page: page.success ? page.data : 1,
    search: readParam(HISTORY.q, params.get(DAYBOOK_HISTORY_PARAMS.search)) ?? "",
    to: readParam(HISTORY.to, params.get(DAYBOOK_HISTORY_PARAMS.to)) ?? "",
    typeKey: readParam(HISTORY.type, params.get(DAYBOOK_HISTORY_PARAMS.type)) ?? DAYBOOK_ALL_FILTER,
  };
}

/** `base` with History's keys replaced by `value`; the page is omitted on the first page. */
export function writeDaybookHistoryParams(
  base: URLSearchParams,
  value: DaybookHistoryUrlState
): URLSearchParams {
  const next = new URLSearchParams(base);
  deleteParams(next, DAYBOOK_HISTORY_PARAMS);
  setParam(next, DAYBOOK_HISTORY_PARAMS.search, HISTORY.q, value.search);
  if (value.typeKey !== DAYBOOK_ALL_FILTER) {
    setParam(next, DAYBOOK_HISTORY_PARAMS.type, HISTORY.type, value.typeKey);
  }
  if (value.authorId !== DAYBOOK_ALL_FILTER) {
    setParam(next, DAYBOOK_HISTORY_PARAMS.author, HISTORY.author, value.authorId);
  }
  setParam(next, DAYBOOK_HISTORY_PARAMS.from, HISTORY.from, value.from);
  setParam(next, DAYBOOK_HISTORY_PARAMS.to, HISTORY.to, value.to);
  if (value.page > 1) next.set(DAYBOOK_HISTORY_PARAMS.page, String(value.page));
  return next;
}
