import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapLotTableRows } from "@/lib/mappers/lot";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  // `status` is a facet so the shared parser accepts it; the RPC validates the five values.
  facets: ["status", "quarry", "colour", "available", "quotedPrice"],
  paged: true,
  ranges: ["heightMax", "heightMin", "lengthMax", "lengthMin"],
  search: true,
  sorts: [],
};

const lotTableGroupSchema = z.object({
  available: z.number().int().nonnegative(),
  block_code: z.string(),
  colour: z.string(),
  dimensions: z.string(),
  quarry: z.string(),
  reserved: z.number().int().nonnegative(),
  sold: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});

const lotTableRowSchema = z.object({
  available_slabs: z.number().int().nonnegative(),
  average_cost: z.string().nullable(),
  can_delete: z.boolean(),
  cumulative_area: z.string(),
  groups: z.array(lotTableGroupSchema),
  lot_id: z.uuid(),
  lot_number: z.number().int().positive(),
  material: z.string(),
  name: z.string(),
  notes: z.string(),
  production_cost: z.string().nullable(),
  quoted_price: z.string().nullable(),
  reserved_slabs: z.number().int().nonnegative(),
  slab_codes: z.array(z.string()),
  status: z.string(),
  stocked_at: z.string(),
  total_count: z.number().int().nonnegative(),
  total_slabs: z.number().int().nonnegative(),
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
    invalidMessage: "Invalid lot table parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_lots", {
        p_available: validated.facets.available,
        p_colour: validated.facets.colour,
        p_from: validated.from,
        p_height_max: validated.ranges.heightMax,
        p_height_min: validated.ranges.heightMin,
        p_length_max: validated.ranges.lengthMax,
        p_length_min: validated.ranges.lengthMin,
        p_page: validated.page,
        p_page_size: validated.pageSize,
        p_quarry: validated.facets.quarry,
        p_quoted_price: validated.facets.quotedPrice,
        p_search: validated.q,
        p_status: validated.facets.status,
        p_to: validated.to,
      }),
    request,
  });
  if (!read.ok) return noStore(read.error);
  const { data, error } = read.result;

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_lots returned no data" },
      method: request.method,
      route: "/api/lots/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Lots could not be loaded.", 500));
  }

  const rows = z.array(lotTableRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_lots returned no usable rows" },
      method: request.method,
      route: "/api/lots/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Lots could not be loaded.", 500));
  }
  return noStore(
    createSuccessResponse({
      rows: mapLotTableRows(rows.data),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
