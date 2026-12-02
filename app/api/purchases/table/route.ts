import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapBlockPurchaseRows } from "@/lib/mappers/block-purchases";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  facets: ["colour", "quarry", "unit", "status"],
  paged: true,
  search: true,
  sorts: ["id", "material", "party", "date", "status"],
};

const blockPurchaseRowSchema = z.object({
  billed_quantity: z.string().nullable(),
  block_code: z.string(),
  block_position: z.number().int().positive(),
  can_delete: z.boolean(),
  colour_name: z.string(),
  group_total_count: z.number().int().nonnegative(),
  marked: z.string(),
  page: z.number().int().positive(),
  page_count: z.number().int().positive(),
  page_start: z.number().int().nonnegative(),
  price: z.string().nullable(),
  purchase_cost: z.string().nullable(),
  purchase_id: z.uuid(),
  purchase_number: z.number().int().positive(),
  quarry_name: z.string(),
  received_height: z.string().nullable(),
  received_length: z.string().nullable(),
  received_width: z.string().nullable(),
  status: z.string(),
  total_count: z.number().int().nonnegative(),
  unit: z.string(),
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
    invalidMessage: "Invalid block purchase parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_block_purchases", {
        p_colour: validated.facets.colour,
        p_dir: validated.dir,
        p_from: validated.from,
        p_page: validated.page,
        p_page_size: validated.pageSize,
        p_quarry: validated.facets.quarry,
        p_search: validated.q,
        p_sort: validated.sort,
        p_status: validated.facets.status,
        p_to: validated.to,
        p_unit: validated.facets.unit,
      }),
    request,
  });
  if (!read.ok) return noStore(read.error);
  const { data, error } = read.result;

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_block_purchases returned no data" },
      method: request.method,
      route: "/api/purchases/table",
      userId: read.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Block purchases could not be loaded.", 500)
    );
  }

  const rows = z.array(blockPurchaseRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_block_purchases returned no usable rows" },
      method: request.method,
      route: "/api/purchases/table",
      userId: read.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Block purchases could not be loaded.", 500)
    );
  }
  const [first] = rows.data;
  return noStore(
    createSuccessResponse({
      page: first?.page ?? 1,
      pageCount: first?.page_count ?? 1,
      pageStart: first?.page_start ?? 0,
      rows: mapBlockPurchaseRows(rows.data),
      total: first?.total_count ?? 0,
    })
  );
}
