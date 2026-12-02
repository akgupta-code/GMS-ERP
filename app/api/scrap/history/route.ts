import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapScrapEntries } from "@/lib/mappers/scrap";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  facets: ["quarry", "colour", "stage", "recordedBy"],
  paged: true,
  search: true,
  sorts: ["recorded", "area"],
};

const scrapItemSchema = z.object({
  area: z.string(),
  colour: z.string(),
  lot_code: z.string().nullable(),
  quarry: z.string(),
  recipient_codes: z.array(z.string()),
  slab_code: z.string(),
  stage: z.string(),
});

const scrapHistoryRowSchema = z.object({
  can_delete: z.boolean(),
  created_at: z.string(),
  created_by_role: z.string(),
  items: z.array(scrapItemSchema),
  processing_code: z.string().nullable(),
  reason: z.string(),
  scrap_id: z.uuid(),
  scrap_number: z.number().int().positive(),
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
    invalidMessage: "Invalid scrap history parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_scrap_history", {
        p_colour: validated.facets.colour,
        p_dir: validated.dir,
        p_from: validated.from,
        p_page: validated.page,
        p_page_size: validated.pageSize,
        p_quarry: validated.facets.quarry,
        p_recorded_by: validated.facets.recordedBy,
        p_search: validated.q,
        p_sort: validated.sort,
        p_stage: validated.facets.stage,
        p_to: validated.to,
      }),
    request,
  });
  if (!read.ok) return noStore(read.error);
  const { data, error } = read.result;

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_scrap_history returned no data" },
      method: request.method,
      route: "/api/scrap/history",
      userId: read.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Scrap entries could not be loaded.", 500)
    );
  }

  const rows = z.array(scrapHistoryRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_scrap_history returned no usable rows" },
      method: request.method,
      route: "/api/scrap/history",
      userId: read.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Scrap entries could not be loaded.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      entries: mapScrapEntries(rows.data),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
