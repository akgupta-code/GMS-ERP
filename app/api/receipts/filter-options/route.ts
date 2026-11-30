import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const receiptFilterOptionsRowSchema = z.object({
  carriers: z.array(z.string()),
  colours: z.array(z.string()),
  quarries: z.array(z.string()),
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

  if ([...new URL(request.url).searchParams.keys()].length > 0) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid receipt filter parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("receipt_filter_options"),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "receipt_filter_options returned no data" },
      method: request.method,
      route: "/api/receipts/filter-options",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Receipt filters could not be loaded.", 500)
    );
  }

  const row = receiptFilterOptionsRowSchema.safeParse((data as unknown[])[0]);
  if (!row.success) {
    logDatabaseError({
      error: { message: "receipt_filter_options returned no usable row" },
      method: request.method,
      route: "/api/receipts/filter-options",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Receipt filters could not be loaded.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      carriers: row.data.carriers,
      colours: row.data.colours,
      quarries: row.data.quarries,
    })
  );
}
