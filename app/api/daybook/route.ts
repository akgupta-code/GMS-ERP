import { after } from "next/server";
import { daybookRpcError, daybookUnavailableError } from "@/lib/api/daybook-errors";
import { searchParamsObject, signResponsePhotos } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import {
  authorizeMemberRead,
  authorizeMemberWrite,
  confirmMemberRead,
} from "@/lib/api/master-request";
import { noStore } from "@/lib/api/no-store";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOriginRead } from "@/lib/auth/require-same-origin";
import {
  type DaybookCreatedRow,
  type DaybookListRow,
  daybookListPaths,
  toDaybookCreated,
  toDaybookEntry,
} from "@/lib/mappers/daybook";
import { entryAuthorAvatarUrls } from "@/lib/profiles/author-avatars";
import { sendDaybookNotification } from "@/lib/push/send-daybook-notification";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { daybookCreateSchema, daybookFeedQuerySchema } from "@/lib/validations/daybook";
import type { DaybookEntry, DaybookFeedCursor, DaybookFeedPage } from "@/types/daybook";

const ROUTE = "/api/daybook";
// A save carries up to five photo paths and 4,000 characters, so 64 KiB is ample.
const MAX_BODY_BYTES = 65_536;

/** The pending feed, newest first. Each page is one database read plus one signing call. */
export async function GET(request: Request) {
  if (!hasSameOriginRead(request)) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeMemberRead(request);
  if (authorization.error) return noStore(authorization.error);

  const parsed = daybookFeedQuerySchema.safeParse(searchParamsObject(request));
  if (!parsed.success) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid feed.")
    );
  }
  const { attention, author, before, beforeId, limit, onOrBefore, q, type } = parsed.data;

  const supabase = await createServerSupabaseClient();
  // One row past the page tells whether another page exists. The attention filter is refused for an
  // employee by the database (42501), so the route passes it through unchanged.
  const { data, error } = await supabase.rpc("query_daybook_feed", {
    p_attention: attention ?? null,
    p_author_id: author ?? null,
    p_before_created_at: before ?? null,
    p_before_id: beforeId ?? null,
    p_limit: limit + 1,
    p_on_or_before: onOrBefore ?? null,
    p_search: q,
    p_type_key: type ?? null,
  });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "feed")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const rows = (data ?? []) as DaybookListRow[];
  const pageRows = rows.slice(0, limit);
  const urls = await signResponsePhotos(daybookListPaths(pageRows), {
    method: request.method,
    route: ROUTE,
    userId: authorization.session.userId,
  });
  if (urls instanceof Response) return urls;

  const avatars = await entryAuthorAvatarUrls(
    supabase,
    pageRows.map((row) => row.entry_id),
    { method: request.method, route: ROUTE, userId: authorization.session.userId }
  );
  const mapped = pageRows.map((row) => toDaybookEntry(row, urls, avatars));
  const entries = mapped.filter((entry): entry is DaybookEntry => entry !== null);
  if (entries.length !== mapped.length) {
    return logDatabaseFailure(noStore(daybookUnavailableError("feed")), {
      error: { message: "query_daybook_feed returned no usable row" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const last = pageRows.at(-1);
  const nextCursor: DaybookFeedCursor | null =
    rows.length > limit && last ? { before: last.created_at, beforeId: last.entry_id } : null;

  const refusal = await confirmMemberRead(authorization.session.userId);
  if (refusal) return noStore(refusal);

  const page: DaybookFeedPage = { nextCursor, rows: entries };
  return noStore(createSuccessResponse(page));
}

/**
 * Logs a new entry. An identical replay of the request returns the saved entry and sends no second
 * notification: the push goes only when the database reports the entry as new.
 */
export async function POST(request: Request) {
  const authorization = await authorizeMemberWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Entry request is too large.", 413));
  const parsed = daybookCreateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid entry.")
    );

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("create_daybook_entry", {
    p_description: parsed.data.description,
    p_particulars: parsed.data.particulars,
    p_photo_paths: parsed.data.photoPaths,
    p_request_id: parsed.data.requestId,
    p_type_key: parsed.data.typeKey,
  });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "create")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const row = (data as DaybookCreatedRow[] | null)?.[0];
  const created = row ? toDaybookCreated(row) : null;
  if (!(row && created)) {
    return logDatabaseFailure(noStore(daybookUnavailableError("create")), {
      error: { message: "create_daybook_entry returned no usable row" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  if (row.is_new) {
    after(() =>
      sendDaybookNotification({
        actingUserId: authorization.session.userId,
        authorName: row.author_name,
        entryCode: row.entry_code,
        entryId: row.entry_id,
        typeLabel: row.type_label,
      })
    );
  }
  return noStore(createSuccessResponse(created, 201));
}
