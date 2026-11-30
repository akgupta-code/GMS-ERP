import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapTransportRate } from "@/lib/mappers/transport-rate";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  facets: [],
  paged: true,
  search: true,
  sorts: ["carrierId", "quarryId", "rate"],
};

const transportRateRowSchema = z.object({
  carrier_id: z.uuid(),
  carrier_name: z.string(),
  quarry_id: z.uuid(),
  quarry_name: z.string(),
  rate_text: z.string(),
  total_count: z.number().int().nonnegative(),
  transport_rate_id: z.uuid(),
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
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid transport rate table parameters.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("query_transport_rates", {
    p_dir: query.dir,
    p_page: query.page,
    p_page_size: query.pageSize,
    p_search: query.q,
    p_sort: query.sort,
  });

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_transport_rates returned no data" },
      method: request.method,
      route: "/api/transport-rates/table",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Transport rates could not be loaded.", 500)
    );
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const rows = z.array(transportRateRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_transport_rates returned no usable rows" },
      method: request.method,
      route: "/api/transport-rates/table",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Transport rates could not be loaded.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      rows: rows.data.map((row) =>
        mapTransportRate(
          {
            carrier_id: row.carrier_id,
            carrier_name: row.carrier_name,
            quarry_id: row.quarry_id,
            quarry_name: row.quarry_name,
            rate_text: row.rate_text,
            transport_rate_id: row.transport_rate_id,
            version: row.version,
          },
          { used: row.used }
        )
      ),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
