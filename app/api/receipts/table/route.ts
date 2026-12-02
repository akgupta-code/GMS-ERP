import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMemberTableRead } from "@/lib/api/member-table-read";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapReceiptTableRows } from "@/lib/mappers/receipt";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const QUERY: TableQuerySpec = {
  dateRange: true,
  facets: ["quarry", "colour", "carrier", "measurement"],
  paged: true,
  search: true,
  sorts: [],
};

const receiptTableLineSchema = z.object({
  block_code: z.string(),
  height: z.string(),
  length: z.string(),
  width: z.string(),
});

const receiptTableRowSchema = z.object({
  block_codes: z.array(z.string()),
  can_delete: z.boolean(),
  carrier_name: z.string(),
  legacy_dimensions: z.boolean(),
  lines: z.array(receiptTableLineSchema),
  material: z.string(),
  quarry_name: z.string(),
  receipt_id: z.uuid(),
  receipt_number: z.number().int().positive(),
  received_at: z.string(),
  total_count: z.number().int().nonnegative(),
  transport_charge: z.string().nullable(),
  vehicle_no: z.string().nullable(),
  version: z.number().int().positive(),
  volume: z.string().nullable(),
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
    invalidMessage: "Invalid receipt table parameters.",
    query,
    read: (validated) =>
      supabase.rpc("query_receipts", {
        p_carrier: validated.facets.carrier,
        p_colour: validated.facets.colour,
        p_from: validated.from,
        p_measurement: validated.facets.measurement,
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
      error: error ?? { message: "query_receipts returned no data" },
      method: request.method,
      route: "/api/receipts/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Receipts could not be loaded.", 500));
  }

  const rows = z.array(receiptTableRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_receipts returned no usable rows" },
      method: request.method,
      route: "/api/receipts/table",
      userId: read.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Receipts could not be loaded.", 500));
  }
  return noStore(
    createSuccessResponse({
      receipts: mapReceiptTableRows(rows.data),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
