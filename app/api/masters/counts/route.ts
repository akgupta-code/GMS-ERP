import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMasterRead, confirmMasterRead } from "@/lib/api/master-request";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const countRowSchema = z.object({
  category: z.enum([
    "quarries",
    "carriers",
    "transport",
    "dressing",
    "sawing",
    "processing",
    "stock",
    "customers",
    "contractors",
  ]),
  count: z.number().int().nonnegative(),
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

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("master_category_counts");

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "master_category_counts returned no data" },
      method: request.method,
      route: "/api/masters/counts",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Master counts could not be loaded.", 500)
    );
  }

  const sessionError = await confirmMasterRead(authorization.session.userId);
  if (sessionError) return sessionError;

  const rows = z.array(countRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "master_category_counts returned no usable rows" },
      method: request.method,
      route: "/api/masters/counts",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Master counts could not be loaded.", 500)
    );
  }
  return noStore(createSuccessResponse(rows.data));
}
