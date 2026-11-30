import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { parseMasterOptionQuery } from "@/lib/api/master-option-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface MasterOptionRouteContext {
  params: Promise<{ kind: string }>;
}

const optionRowSchema = z.object({
  detail: z.string().nullable(),
  label: z.string(),
  option_id: z.uuid(),
  total_count: z.number().int().nonnegative(),
});

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/**
 * One searched page of a master list for the factory forms, in place of the app-wide option list.
 * The guard is the member option read (`list_master_options`); the customer kind is an
 * administrator master read, as `list_customers`.
 */
export async function GET(request: Request, { params }: MasterOptionRouteContext) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));

  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { kind: kindText } = await params;
  const query = parseMasterOptionQuery(new URL(request.url).searchParams, kindText);
  if (query === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid master option parameters."));
  }
  if (query.kind === "customer" && authorization.session.role !== "admin") {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("search_master_options", {
      p_exclude: query.exclude,
      p_kind: query.kind,
      p_page: query.page,
      p_page_size: query.pageSize,
      p_quarry_id: query.quarry,
      p_search: query.q,
      p_type: query.type,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "search_master_options returned no data" },
      method: request.method,
      route: "/api/master-options/[kind]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Master options could not be loaded.", 500)
    );
  }

  const rows = z.array(optionRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "search_master_options returned no usable rows" },
      method: request.method,
      route: "/api/master-options/[kind]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Master options could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse({
      rows: rows.data.map((row) => ({
        detail: row.detail,
        id: row.option_id,
        label: row.label,
      })),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
