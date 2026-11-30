import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const stockRowSchema = z.object({
  dressed: z.number().int().nonnegative(),
  dressed_volume: z.string(),
  quarry: z.string(),
  undressed: z.number().int().nonnegative(),
});

const overviewSchema = z.object({
  awaiting_dressing: z.number().int().nonnegative(),
  dressed_available: z.number().int().nonnegative(),
  stock: z.array(stockRowSchema),
  wastage_percent: z.string().nullable(),
  wastage_total: z.string(),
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
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const params = new URL(request.url).searchParams;
  if ([...params.keys()].length > 0) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid dressing overview parameters.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_dressing_overview"),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "get_dressing_overview returned no data" },
      method: request.method,
      route: "/api/dressing/overview",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The dressing overview could not be loaded.", 500)
    );
  }

  const overview = overviewSchema.safeParse(data);
  if (!overview.success) {
    logDatabaseError({
      error: { message: "get_dressing_overview returned no usable body" },
      method: request.method,
      route: "/api/dressing/overview",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The dressing overview could not be loaded.", 500)
    );
  }
  const body = overview.data;
  return noStore(
    createSuccessResponse({
      awaitingDressing: body.awaiting_dressing,
      dressedAvailable: body.dressed_available,
      stock: body.stock.map((row) => ({
        dressed: row.dressed,
        dressedVolume: row.dressed_volume,
        quarry: row.quarry,
        undressed: row.undressed,
      })),
      wastagePercent: body.wastage_percent,
      wastageTotal: body.wastage_total,
    })
  );
}
