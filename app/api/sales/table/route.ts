import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapSaleTableRows } from "@/lib/mappers/sales";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  facets: ["booking", "colour", "customer", "quarry"],
  paged: true,
  search: true,
  sorts: ["date", "id", "material", "party"],
};

const saleTableRowSchema = z.object({
  actual_sqft: z.string(),
  billed_sqft: z.string(),
  booking_code: z.string(),
  difference: z.string(),
  item_count: z.number().int().nonnegative(),
  lot_codes: z.array(z.string()),
  material: z.string(),
  net: z.string().nullable(),
  party: z.string(),
  price: z.string().nullable(),
  revenue: z.string().nullable(),
  sale_number: z.number().int().positive(),
  sold_on: z.string(),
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
    invalidMessage: "Invalid sales table parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_sales", {
        p_booking: validated.facets.booking,
        p_colour: validated.facets.colour,
        p_customer: validated.facets.customer,
        p_dir: validated.dir,
        p_from: validated.from,
        p_page: validated.page,
        p_page_size: validated.pageSize,
        p_quarry: validated.facets.quarry,
        p_search: validated.q,
        p_sort: validated.sort,
        p_to: validated.to,
      }),
    request,
  });
  if (!read.ok) return noStore(read.error);
  const { data, error } = read.result;

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_sales returned no data" },
      method: request.method,
      route: "/api/sales/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Sales could not be loaded.", 500));
  }

  const rows = z.array(saleTableRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_sales returned no usable rows" },
      method: request.method,
      route: "/api/sales/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Sales could not be loaded.", 500));
  }
  return noStore(
    createSuccessResponse({
      rows: mapSaleTableRows(rows.data),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
