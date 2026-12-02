import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapSawingTableRows } from "@/lib/mappers/sawing";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  facets: ["quarry", "colour", "machine", "outputVariance"],
  paged: true,
  search: true,
  sorts: [],
};

const sawingTableRowSchema = z.object({
  can_delete: z.boolean(),
  colour_name: z.string(),
  dimensional_wastage: z.string(),
  hours: z.string(),
  ideal_count: z.number().int().nonnegative(),
  input_volume: z.string(),
  machine_name: z.string(),
  output_area: z.string(),
  piece_code: z.string(),
  sawed_in: z.string(),
  sawing_cost: z.string().nullable(),
  sawing_id: z.uuid(),
  sawing_number: z.number().int().positive(),
  sawing_wastage: z.string(),
  slab_count: z.number().int().nonnegative(),
  thickness: z.string(),
  total_count: z.number().int().nonnegative(),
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

  const query = parseTableQuery(new URL(request.url).searchParams, QUERY);
  const supabase = await createServerSupabaseClient();
  const read = await authorizeMemberTableRead({
    invalidMessage: "Invalid sawing table parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_sawing_jobs", {
        p_colour: validated.facets.colour,
        p_from: validated.from,
        p_machine: validated.facets.machine,
        p_output_variance: validated.facets.outputVariance,
        p_page: validated.page,
        p_page_size: validated.pageSize,
        p_quarry: validated.facets.quarry,
        p_search: validated.q,
        p_to: validated.to,
      }),
    request,
  });
  if (!read.ok) return noStore(read.error);
  const { data, error } = read.result;

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_sawing_jobs returned no data" },
      method: request.method,
      route: "/api/sawing/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Sawing jobs could not be loaded.", 500));
  }

  const rows = z.array(sawingTableRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_sawing_jobs returned no usable rows" },
      method: request.method,
      route: "/api/sawing/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Sawing jobs could not be loaded.", 500));
  }
  return noStore(
    createSuccessResponse({
      rows: mapSawingTableRows(rows.data),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
