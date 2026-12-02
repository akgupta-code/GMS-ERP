import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapSawingMachine } from "@/lib/mappers/sawing-machine";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  facets: [],
  paged: true,
  search: true,
  sorts: ["name", "area"],
};

const sawingMachineRowSchema = z.object({
  area_text: z.string(),
  name: z.string(),
  sawing_machine_id: z.uuid(),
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
      createErrorResponse("VALIDATION_ERROR", "Invalid sawing machine table parameters.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("query_sawing_machines", {
    p_dir: query.dir,
    p_page: query.page,
    p_page_size: query.pageSize,
    p_search: query.q,
    p_sort: query.sort,
  });

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_sawing_machines returned no data" },
      method: request.method,
      route: "/api/sawing-machines/table",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Sawing machines could not be loaded.", 500)
    );
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const rows = z.array(sawingMachineRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_sawing_machines returned no usable rows" },
      method: request.method,
      route: "/api/sawing-machines/table",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Sawing machines could not be loaded.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      rows: rows.data.map((row) =>
        mapSawingMachine({
          area_text: row.area_text,
          name: row.name,
          sawing_machine_id: row.sawing_machine_id,
          used: row.used,
          version: row.version,
        })
      ),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
