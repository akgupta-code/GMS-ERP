import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapSlabTableRows } from "@/lib/mappers/slabs";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  facets: ["colour", "quarry", "stage", "status"],
  paged: true,
  ranges: ["lengthMin", "lengthMax", "heightMin", "heightMax"],
  search: true,
  sorts: [],
};

const slabTableRowSchema = z.object({
  colour_name: z.string(),
  cost: z.string().nullable(),
  lot_code: z.string().nullable(),
  piece_code: z.string(),
  quarry_name: z.string(),
  reserved: z.boolean(),
  sawed_out: z.string(),
  sawing_number: z.number().int().positive(),
  serial: z.number().int().positive(),
  slab_code: z.string(),
  slab_height: z.string(),
  slab_id: z.uuid(),
  slab_length: z.string(),
  stage: z.string(),
  status: z.string(),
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

export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));

  const query = parseTableQuery(new URL(request.url).searchParams, QUERY);
  const supabase = await createServerSupabaseClient();
  const read = await authorizeMemberTableRead({
    invalidMessage: "Invalid slab table parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_slabs", {
        p_colour: validated.facets.colour,
        p_from: validated.from,
        p_height_max: validated.ranges.heightMax,
        p_height_min: validated.ranges.heightMin,
        p_length_max: validated.ranges.lengthMax,
        p_length_min: validated.ranges.lengthMin,
        p_page: validated.page,
        p_page_size: validated.pageSize,
        p_quarry: validated.facets.quarry,
        p_search: validated.q,
        p_stage: validated.facets.stage,
        p_status: validated.facets.status,
        p_to: validated.to,
      }),
    request,
  });
  if (!read.ok) return noStore(read.error);
  const { data, error } = read.result;

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_slabs returned no data" },
      method: request.method,
      route: "/api/slabs/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Slabs could not be loaded.", 500));
  }

  const rows = z.array(slabTableRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_slabs returned no usable rows" },
      method: request.method,
      route: "/api/slabs/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Slabs could not be loaded.", 500));
  }
  return noStore(
    createSuccessResponse({
      rows: mapSlabTableRows(rows.data),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
