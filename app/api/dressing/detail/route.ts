import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapDressingDetail } from "@/lib/mappers/production-detail";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const dimensionsSchema = z.object({
  height: z.string(),
  length: z.string(),
  width: z.string(),
});

const dressingDetailSchema = z.object({
  cuts: z.array(
    z.object({
      cost: z.string().nullable(),
      count: z.number().int().nonnegative(),
      machine: z.string(),
    })
  ),
  dressed_at: z.string(),
  dressed_volume: z.string(),
  dressing_cost: z.string().nullable(),
  id: z.string(),
  input_dimensions: dimensionsSchema.nullable(),
  input_dressing: z.string().nullable(),
  input_piece: z.string().nullable(),
  input_volume: z.string(),
  notes: z.string(),
  original_dimensions: dimensionsSchema.nullable(),
  original_volume: z.string(),
  outputs: z.array(
    z.object({ code: z.string(), height: z.string(), length: z.string(), width: z.string() })
  ),
  parent_block: z.string(),
  wastage: z.string(),
  wastage_percent: z.string(),
});

/** The reference the details sheet holds: `DRS-n`, with or without the display `#`. */
const REFERENCE_PATTERN = /^#?DRS-[1-9]\d*$/;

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
  const reference = params.get("reference");
  if (
    [...params.keys()].some((key) => key !== "reference") ||
    params.getAll("reference").length > 1 ||
    reference === null ||
    !REFERENCE_PATTERN.test(reference)
  ) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid dressing detail request."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_dressing_detail", { p_reference: reference }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/dressing/detail",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The dressing entry could not be loaded.", 500)
    );
  }
  // The read returns no body for a reference that no longer exists.
  if (data === null) {
    return noStore(createErrorResponse("NOT_FOUND", "Dressing entry not found.", 404));
  }

  const detail = dressingDetailSchema.safeParse(data);
  if (!detail.success) {
    logDatabaseError({
      error: { message: "get_dressing_detail returned no usable body" },
      method: request.method,
      route: "/api/dressing/detail",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The dressing entry could not be loaded.", 500)
    );
  }

  return noStore(createSuccessResponse(mapDressingDetail(detail.data)));
}
