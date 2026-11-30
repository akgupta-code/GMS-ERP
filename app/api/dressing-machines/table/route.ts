import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapDressingMachine } from "@/lib/mappers/dressing-machine";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  facets: [],
  paged: true,
  search: true,
  sorts: ["name", "rate"],
};

const dressingMachineRowSchema = z.object({
  dressing_machine_id: z.uuid(),
  name: z.string(),
  rate_text: z.string(),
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
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid dressing machine table parameters.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("query_dressing_machines", {
    p_dir: query.dir,
    p_page: query.page,
    p_page_size: query.pageSize,
    p_search: query.q,
    p_sort: query.sort,
  });

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_dressing_machines returned no data" },
      method: request.method,
      route: "/api/dressing-machines/table",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Dressing machines could not be loaded.", 500)
    );
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const rows = z.array(dressingMachineRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_dressing_machines returned no usable rows" },
      method: request.method,
      route: "/api/dressing-machines/table",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Dressing machines could not be loaded.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      rows: rows.data.map((row) =>
        mapDressingMachine({
          dressing_machine_id: row.dressing_machine_id,
          name: row.name,
          rate_text: row.rate_text,
          used: row.used,
          version: row.version,
        })
      ),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
