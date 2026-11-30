import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const lotFilterOptionsRowSchema = z.object({
  available: z.array(z.string()),
  colours: z.array(z.string()),
  quarries: z.array(z.string()),
  quoted_prices: z.array(z.string()),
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

  const params = new URL(request.url).searchParams;
  if ([...params.keys()].length > 0) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid lot filter parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("lot_filter_options"),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "lot_filter_options returned no data" },
      method: request.method,
      route: "/api/lots/filter-options",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Lot filters could not be loaded.", 500));
  }

  const row = lotFilterOptionsRowSchema.safeParse((data as unknown[])[0]);
  if (!row.success) {
    logDatabaseError({
      error: { message: "lot_filter_options returned no usable row" },
      method: request.method,
      route: "/api/lots/filter-options",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Lot filters could not be loaded.", 500));
  }
  return noStore(
    createSuccessResponse({
      available: row.data.available,
      colours: row.data.colours,
      quarries: row.data.quarries,
      quotedPrices: row.data.quoted_prices,
    })
  );
}
