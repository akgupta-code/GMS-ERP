import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapSaleBookingTableRows } from "@/lib/mappers/sale-booking-table";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  facets: ["colour", "quarry", "customer", "pricing", "status"],
  paged: true,
  search: true,
  sorts: ["id", "material", "party", "date", "status"],
};

const saleBookingTableRowSchema = z.object({
  allowance: z.string().nullable(),
  average_rate: z.string().nullable(),
  booked_on: z.string(),
  booking_id: z.uuid(),
  booking_number: z.number().int().positive(),
  can_delete: z.boolean(),
  can_dispatch: z.boolean(),
  can_edit: z.boolean(),
  customer_name: z.string(),
  dispatch_label: z.string(),
  dispatched_slabs: z.number().int().nonnegative(),
  has_pending_dispatch: z.boolean(),
  material: z.string(),
  pending_dispatch: z.boolean(),
  priced: z.boolean(),
  quantity: z.number().int().nonnegative(),
  related_lots: z.array(
    z.object({
      lot_name: z.string(),
      lot_number: z.number().int().positive(),
    })
  ),
  remaining_billed: z.string(),
  remaining_slabs: z.number().int().nonnegative(),
  revision: z.number().int().positive(),
  status: z.string(),
  total_count: z.number().int().nonnegative(),
  total_slabs: z.number().int().nonnegative(),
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
    invalidMessage: "Invalid booking table parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_sale_bookings", {
        p_colour: validated.facets.colour,
        p_customer: validated.facets.customer,
        p_dir: validated.dir,
        p_from: validated.from,
        p_page: validated.page,
        p_page_size: validated.pageSize,
        p_pricing: validated.facets.pricing,
        p_quarry: validated.facets.quarry,
        p_search: validated.q,
        p_sort: validated.sort,
        p_status: validated.facets.status,
        p_to: validated.to,
      }),
    request,
  });
  if (!read.ok) return noStore(read.error);
  const { data, error } = read.result;

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_sale_bookings returned no data" },
      method: request.method,
      route: "/api/sale-bookings/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Bookings could not be loaded.", 500));
  }

  const rows = z.array(saleBookingTableRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_sale_bookings returned no usable rows" },
      method: request.method,
      route: "/api/sale-bookings/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Bookings could not be loaded.", 500));
  }
  return noStore(
    createSuccessResponse({
      // Every row carries the same page-wide flag, so an empty page reports no request; the poll
      // then has nothing on screen to refresh.
      pendingDispatch: rows.data[0]?.has_pending_dispatch ?? false,
      rows: mapSaleBookingTableRows(rows.data),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
