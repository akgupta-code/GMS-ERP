import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { optionPage, parseOptionQuery } from "@/lib/api/option-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { lotCode } from "@/lib/mappers/lot";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ROUTE = "/api/lots/destination-options";

const destinationSchema = z.object({
  lot_id: z.uuid(),
  lot_number: z.number().int().positive(),
  name: z.string(),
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

function invalidParameters() {
  return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid lot destination parameters."));
}

/**
 * The lot destination picker's page read. `search`, `page` and `pageSize` are the shared picker's
 * own parameters; `exclude` is the lot a move leaves, which is never offered. The shared parser
 * judges everything else.
 */
export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const params = new URL(request.url).searchParams;
  const exclude = params.get("exclude");
  if (
    params.getAll("exclude").length > 1 ||
    (exclude !== null && !z.uuid().safeParse(exclude).success)
  ) {
    return invalidParameters();
  }
  const optionParams = new URLSearchParams(params);
  optionParams.delete("exclude");
  const option = parseOptionQuery(optionParams);
  if (option === null) return invalidParameters();

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("lot_destination_options", {
      p_excluded_lot_id: exclude,
      p_page: option.page,
      p_page_size: option.pageSize,
      p_search: option.search,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "lot_destination_options returned no data" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The destination lots could not be loaded.", 500)
    );
  }

  const rows = z.array(destinationSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "lot_destination_options returned no usable rows" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The destination lots could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse(
      optionPage(
        rows.data.map((row) => ({
          lotCode: lotCode(row.lot_number),
          lotId: row.lot_id,
          lotNumber: row.lot_number,
          name: row.name,
          version: row.version,
        })),
        rows.data[0]?.total_count ?? 0
      )
    )
  );
}
