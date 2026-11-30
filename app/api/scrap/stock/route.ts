import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  facets: ["quarry", "colour"],
  sorts: ["quarry", "colour", "count", "area"],
};

const scrapStockRowSchema = z.object({
  area: z.string(),
  colour: z.string(),
  item_count: z.number().int().nonnegative(),
  quarry: z.string(),
  total_area: z.string(),
  total_items: z.number().int().nonnegative(),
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

function hasExpectedUser(request: Request, userId: string): boolean {
  return request.headers.get("X-Expected-User-Id") === userId;
}

export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const query = parseTableQuery(new URL(request.url).searchParams, QUERY);
  if (query === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid scrap stock parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("query_scrap_stock", {
      p_colour: query.facets.colour,
      p_dir: query.dir,
      p_quarry: query.facets.quarry,
      p_sort: query.sort,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_scrap_stock returned no data" },
      method: request.method,
      route: "/api/scrap/stock",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Scrap entries could not be loaded.", 500)
    );
  }

  const rows = z.array(scrapStockRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_scrap_stock returned no usable rows" },
      method: request.method,
      route: "/api/scrap/stock",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Scrap entries could not be loaded.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      groups: rows.data.map((row) => ({
        area: row.area,
        colour: row.colour,
        count: row.item_count,
        quarry: row.quarry,
      })),
      totals: {
        area: rows.data[0]?.total_area ?? "0",
        count: rows.data[0]?.total_items ?? 0,
      },
    })
  );
}
