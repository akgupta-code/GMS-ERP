import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const stageCountsRowSchema = z.object({
  blocks: z.number().int().nonnegative(),
  bookings: z.number().int().nonnegative(),
  // Null for an employee: the day book count is an administrator's.
  daybook_pending: z.number().int().nonnegative().nullable(),
  lots: z.number().int().nonnegative(),
  pieces: z.number().int().nonnegative(),
  processing: z.number().int().nonnegative(),
  receiving: z.number().int().nonnegative(),
  sawing: z.number().int().nonnegative(),
  scrap: z.number().int().nonnegative(),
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
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid stage count parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_stage_counts"),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "get_stage_counts returned no data" },
      method: request.method,
      route: "/api/stage-counts",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Stage counts could not be loaded.", 500));
  }

  const row = stageCountsRowSchema.safeParse((data as unknown[])[0]);
  if (!row.success) {
    logDatabaseError({
      error: { message: "get_stage_counts returned no usable row" },
      method: request.method,
      route: "/api/stage-counts",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Stage counts could not be loaded.", 500));
  }
  return noStore(createSuccessResponse(row.data));
}
