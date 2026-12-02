import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapProcessingTableRows } from "@/lib/mappers/processing";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  facets: ["quarry", "colour", "stage", "machine", "consumable", "hasScrap"],
  paged: true,
  search: true,
  sorts: [],
};

const processingTableRowSchema = z.object({
  block_codes: z.array(z.string()),
  can_delete: z.boolean(),
  colour_name: z.string(),
  consumables: z.string(),
  good_count: z.number().int().nonnegative(),
  machine_name: z.string(),
  processing_cost: z.string().nullable(),
  processing_id: z.uuid(),
  processing_number: z.number().int().positive(),
  scrapped_count: z.number().int().nonnegative(),
  selected_codes: z.array(z.string()),
  stage: z.string(),
  started_at: z.string(),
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
    invalidMessage: "Invalid processing table parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_processing_entries", {
        p_colour: validated.facets.colour,
        p_consumable: validated.facets.consumable,
        p_from: validated.from,
        p_has_scrap: validated.facets.hasScrap,
        p_machine: validated.facets.machine,
        p_page: validated.page,
        p_page_size: validated.pageSize,
        p_quarry: validated.facets.quarry,
        p_search: validated.q,
        p_stage: validated.facets.stage,
        p_to: validated.to,
      }),
    request,
  });
  if (!read.ok) return noStore(read.error);
  const { data, error } = read.result;

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_processing_entries returned no data" },
      method: request.method,
      route: "/api/processing/table",
      userId: read.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Processing entries could not be loaded.", 500)
    );
  }

  const rows = z.array(processingTableRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_processing_entries returned no usable rows" },
      method: request.method,
      route: "/api/processing/table",
      userId: read.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Processing entries could not be loaded.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      rows: mapProcessingTableRows(rows.data),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
