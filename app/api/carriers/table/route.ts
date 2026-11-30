import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapCarrier } from "@/lib/mappers/carrier";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  facets: [],
  paged: true,
  search: true,
  sorts: ["name"],
};

const carrierRowSchema = z.object({
  carrier_id: z.uuid(),
  name: z.string(),
  total_count: z.number().int().nonnegative(),
  used: z.boolean(),
  version: z.number().int().positive(),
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

export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));

  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const query = parseTableQuery(new URL(request.url).searchParams, QUERY);
  if (query === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid carrier table parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("query_carriers", {
    p_dir: query.dir,
    p_page: query.page,
    p_page_size: query.pageSize,
    p_search: query.q,
    p_sort: query.sort,
  });

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_carriers returned no data" },
      method: request.method,
      route: "/api/carriers/table",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Carriers could not be loaded.", 500));
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const rows = z.array(carrierRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_carriers returned no usable rows" },
      method: request.method,
      route: "/api/carriers/table",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Carriers could not be loaded.", 500));
  }
  return noStore(
    createSuccessResponse({
      rows: rows.data.map((row) =>
        mapCarrier({ id: row.carrier_id, name: row.name, version: row.version }, { used: row.used })
      ),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
