import { daybookRpcError, daybookUnavailableError } from "@/lib/api/daybook-errors";
import { searchParamsObject, signResponsePhotos } from "@/lib/api/daybook-request";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { noStore } from "@/lib/api/no-store";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOriginRead } from "@/lib/auth/require-same-origin";
import {
  type DaybookListRow,
  daybookListPaths,
  daybookTotal,
  toDaybookHistoryRow,
} from "@/lib/mappers/daybook";
import { entryAuthorAvatarUrls } from "@/lib/profiles/author-avatars";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { daybookHistoryQuerySchema } from "@/lib/validations/daybook";
import type { DaybookHistoryPage, DaybookHistoryRow } from "@/types/daybook";

const ROUTE = "/api/daybook/history";

/**
 * Done entries, newest entry date first, then newest creation time, then newest id, for administrators only. The date filter is the entry's date, the factory day it is for. `total` is the filtered total, read off the page's first row.
 */
export async function GET(request: Request) {
  if (!hasSameOriginRead(request)) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return noStore(authorization.error);

  const parsed = daybookHistoryQuerySchema.safeParse(searchParamsObject(request));
  if (!parsed.success) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid history.")
    );
  }
  const { author, from, page, pageSize, q, to, type } = parsed.data;

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("query_daybook_history", {
    p_author_id: author ?? null,
    p_from: from ?? null,
    p_page: page,
    p_page_size: pageSize,
    p_search: q,
    p_to: to ?? null,
    p_type_key: type ?? null,
  });
  if (error) {
    return logDatabaseFailure(noStore(daybookRpcError(error.code, error.message, "history")), {
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const rows = (data ?? []) as DaybookListRow[];
  const urls = await signResponsePhotos(daybookListPaths(rows), {
    method: request.method,
    route: ROUTE,
    userId: authorization.session.userId,
  });
  if (urls instanceof Response) return urls;

  const avatars = await entryAuthorAvatarUrls(
    supabase,
    rows.map((row) => row.entry_id),
    { method: request.method, route: ROUTE, userId: authorization.session.userId }
  );
  const mapped = rows.map((row) => toDaybookHistoryRow(row, urls, avatars));
  const entries = mapped.filter((row): row is DaybookHistoryRow => row !== null);
  if (entries.length !== mapped.length) {
    return logDatabaseFailure(noStore(daybookUnavailableError("history")), {
      error: { message: "query_daybook_history returned no usable row" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const refusal = await confirmMasterRead(authorization.session.userId);
  if (refusal) return noStore(refusal);

  const result: DaybookHistoryPage = { rows: entries, total: daybookTotal(rows) };
  return noStore(createSuccessResponse(result));
}
