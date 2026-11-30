import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { parseMasterRatesQuery } from "@/lib/api/master-value-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { MasterRate } from "@/types/master-value";

const rateSchema = z.object({
  id: z.uuid(),
  kind: z.enum(["consumable", "dressing", "processing", "sawing"]),
  name: z.string(),
  rate: z.string().nullable(),
  unit: z.string().nullable(),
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

/**
 * The names and rates of the master rows one draft picked. A member receives every name and a
 * consumable's unit but no rate, as every rate column is administrator-only.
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

  const query = parseMasterRatesQuery(new URL(request.url).searchParams);
  if (query === null) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid master rate parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("master_rates", {
      p_consumables: query.consumables,
      p_dressing: query.dressing,
      p_lines: query.lines,
      p_sawing: query.sawing,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "master_rates returned no data" },
      method: request.method,
      route: "/api/master-rates",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Master rates could not be loaded.", 500));
  }

  const rows = z.array(rateSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "master_rates returned no usable rows" },
      method: request.method,
      route: "/api/master-rates",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Master rates could not be loaded.", 500));
  }

  return noStore(createSuccessResponse<{ rows: MasterRate[] }>({ rows: rows.data }));
}
