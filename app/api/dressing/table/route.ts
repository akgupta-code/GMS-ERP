import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapDressingTableRows } from "@/lib/mappers/dressing";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  facets: ["quarry", "colour", "machine", "inputType"],
  paged: true,
  search: true,
  sorts: [],
};

const dressingTableRowSchema = z.object({
  can_delete: z.boolean(),
  colour_name: z.string(),
  cut_count: z.number().int().nonnegative(),
  dressed_at: z.string(),
  dressing_cost: z.string().nullable(),
  dressing_id: z.uuid(),
  dressing_number: z.number().int().positive(),
  input_code: z.string(),
  input_height: z.string(),
  input_length: z.string(),
  input_volume: z.string(),
  input_width: z.string(),
  machine_names: z.string(),
  output_count: z.number().int().nonnegative(),
  output_volume: z.string(),
  total_count: z.number().int().nonnegative(),
  version: z.number().int().positive(),
  wastage: z.string(),
  wastage_percent: z.string(),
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
    invalidMessage: "Invalid dressing parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_dressing_entries", {
        p_colour: validated.facets.colour,
        p_from: validated.from,
        p_input_type: validated.facets.inputType,
        p_machine: validated.facets.machine,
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
      error: error ?? { message: "query_dressing_entries returned no data" },
      method: request.method,
      route: "/api/dressing/table",
      userId: read.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Dressing entries could not be loaded.", 500)
    );
  }

  const rows = z.array(dressingTableRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_dressing_entries returned no usable rows" },
      method: request.method,
      route: "/api/dressing/table",
      userId: read.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Dressing entries could not be loaded.", 500)
    );
  }
  return noStore(createSuccessResponse(mapDressingTableRows(rows.data)));
}
