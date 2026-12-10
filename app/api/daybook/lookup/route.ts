import type { NextResponse } from "next/server";
import { daybookNotFoundError, daybookRpcError } from "@/lib/api/daybook-errors";
import { searchParamsObject } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { authorizeMemberRead, confirmMemberRead } from "@/lib/api/master-request";
import { noStore } from "@/lib/api/no-store";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOriginRead } from "@/lib/auth/require-same-origin";
import { daybookEntryCode } from "@/lib/daybook/entry-reference";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { daybookEntryNumberQuerySchema } from "@/lib/validations/daybook";
import type { ApiResponse } from "@/types/api";
import type { DaybookEntryLookup } from "@/types/daybook";

const ROUTE = "/api/daybook/lookup";
/** The database's page cap. Each search reads one page at a time until the number turns up. */
const PAGE_SIZE = 100;

type ServerSupabase = Awaited<ReturnType<typeof createServerSupabaseClient>>;

/** The columns of `query_daybook_feed` and `query_daybook_history` that a lookup reads. */
interface LookupRow {
  created_at?: string;
  entry_code: string;
  entry_id: string;
  entry_number: number;
}

/** Either the entry the search found (`null` when no row matches), or the database's refusal. */
type SearchOutcome =
  | { failure: NextResponse<ApiResponse<never>> }
  | { found: DaybookEntryLookup | null };

interface SearchContext {
  method: string;
  number: number;
  route: string;
  search: string;
  supabase: ServerSupabase;
  userId: string;
}

function toLookup(rows: LookupRow[], number: number): DaybookEntryLookup | null {
  const row = rows.find((candidate) => Number(candidate.entry_number) === number);
  if (!row || typeof row.entry_id !== "string" || typeof row.entry_code !== "string") return null;
  return { code: row.entry_code, id: row.entry_id };
}

/** The pending feed, one page at a time from `before`, until the number turns up or no page is left. */
async function searchFeed(
  context: SearchContext,
  before: { created_at: string; entry_id: string } | null
): Promise<SearchOutcome> {
  const { data, error } = await context.supabase.rpc("query_daybook_feed", {
    p_before_created_at: before?.created_at ?? null,
    p_before_id: before?.entry_id ?? null,
    p_limit: PAGE_SIZE,
    p_search: context.search,
  });
  if (error) return { failure: refused(context, error) };
  const rows = (data ?? []) as LookupRow[];
  const found = toLookup(rows, context.number);
  const last = rows.at(-1);
  if (found !== null || rows.length < PAGE_SIZE || !last?.created_at) return { found };
  return searchFeed(context, { created_at: last.created_at, entry_id: last.entry_id });
}

/** History, one page at a time, for an administrator: the done entries a feed search does not show. */
async function searchHistory(context: SearchContext, page: number): Promise<SearchOutcome> {
  const { data, error } = await context.supabase.rpc("query_daybook_history", {
    p_author_id: null,
    p_from: null,
    p_page: page,
    p_page_size: PAGE_SIZE,
    p_search: context.search,
    p_to: null,
    p_type_key: null,
  });
  if (error) return { failure: refused(context, error) };
  const rows = (data ?? []) as LookupRow[];
  const found = toLookup(rows, context.number);
  if (found !== null || rows.length < PAGE_SIZE) return { found };
  return searchHistory(context, page + 1);
}

function refused(
  context: SearchContext,
  error: { code: string; message: string }
): NextResponse<ApiResponse<never>> {
  return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "lookup")), {
    error,
    method: context.method,
    route: context.route,
    userId: context.userId,
  });
}

/**
 * The entry with a reference number, for a `DBK-n` address. The search is the day book's own `DBK-n`
 * search, so it reads what the feed and History would show this member: the pending entries for
 * everyone, and the done entries for an administrator. An entry this member cannot see is "removed".
 */
export async function GET(request: Request) {
  if (!hasSameOriginRead(request)) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeMemberRead(request);
  if (authorization.error) return noStore(authorization.error);

  const parsed = daybookEntryNumberQuerySchema.safeParse(searchParamsObject(request));
  if (!parsed.success) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid entry.")
    );
  }
  const { number } = parsed.data;
  const context: SearchContext = {
    method: request.method,
    number,
    route: ROUTE,
    search: daybookEntryCode(number),
    supabase: await createServerSupabaseClient(),
    userId: authorization.session.userId,
  };

  const feed = await searchFeed(context, null);
  if ("failure" in feed) return noStore(feed.failure);
  let outcome: SearchOutcome = feed;
  if (feed.found === null && authorization.session.role === "admin") {
    outcome = await searchHistory(context, 1);
    if ("failure" in outcome) return noStore(outcome.failure);
  }
  if (outcome.found === null) return noStore(daybookNotFoundError());

  const refusal = await confirmMemberRead(authorization.session.userId);
  if (refusal) return noStore(refusal);
  return noStore(createSuccessResponse(outcome.found));
}
