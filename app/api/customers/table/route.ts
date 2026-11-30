import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { parseTableQuery, type TableQuerySpec } from "@/lib/api/table-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { customerToMasterRecord } from "@/lib/mappers/master-customer";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Customer } from "@/types/customer";

const QUERY: TableQuerySpec = {
  facets: [],
  paged: true,
  search: true,
  sorts: ["name", "customerType", "agencyName"],
};

const customerContactRowSchema = z.object({
  id: z.uuid(),
  isActive: z.boolean(),
  name: z.string(),
  phones: z.array(z.object({ id: z.uuid(), number: z.string() })),
});

const customerRowSchema = z.object({
  agency_name: z.string(),
  contacts: z.array(customerContactRowSchema),
  customer_id: z.uuid(),
  customer_type: z.enum(["direct", "agent"]),
  name: z.string(),
  total_count: z.number().int().nonnegative(),
  used: z.boolean(),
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

  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const query = parseTableQuery(new URL(request.url).searchParams, QUERY);
  if (query === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid customer table parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("query_customers", {
    p_dir: query.dir,
    p_page: query.page,
    p_page_size: query.pageSize,
    p_search: query.q,
    p_sort: query.sort,
  });

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "query_customers returned no data" },
      method: request.method,
      route: "/api/customers/table",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Customers could not be loaded.", 500));
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const rows = z.array(customerRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "query_customers returned no usable rows" },
      method: request.method,
      route: "/api/customers/table",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Customers could not be loaded.", 500));
  }
  return noStore(
    createSuccessResponse({
      rows: rows.data.map((row) => {
        const customer: Customer = {
          agencyName: row.agency_name,
          contacts: row.contacts,
          customerType: row.customer_type,
          id: row.customer_id,
          name: row.name,
          usage: { used: row.used },
          version: row.version,
        };
        return customerToMasterRecord(customer);
      }),
      total: rows.data[0]?.total_count ?? 0,
    })
  );
}
