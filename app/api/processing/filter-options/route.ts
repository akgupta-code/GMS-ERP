import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const processingFilterOptionsRowSchema = z.object({
  colours: z.array(z.string()),
  consumables: z.array(z.string()),
  has_scrap: z.array(z.string()),
  machines: z.array(z.string()),
  quarries: z.array(z.string()),
  stages: z.array(z.string()),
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
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid processing filter parameters.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("processing_filter_options"),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "processing_filter_options returned no data" },
      method: request.method,
      route: "/api/processing/filter-options",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Processing filters could not be loaded.", 500)
    );
  }

  const row = processingFilterOptionsRowSchema.safeParse((data as unknown[])[0]);
  if (!row.success) {
    logDatabaseError({
      error: { message: "processing_filter_options returned no usable row" },
      method: request.method,
      route: "/api/processing/filter-options",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Processing filters could not be loaded.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      colours: row.data.colours,
      consumables: row.data.consumables,
      hasScrap: row.data.has_scrap,
      machines: row.data.machines,
      quarries: row.data.quarries,
      stages: row.data.stages,
    })
  );
}
