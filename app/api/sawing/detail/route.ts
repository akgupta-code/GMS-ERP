import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapSawingDetail } from "@/lib/mappers/production-detail";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const dimensionsSchema = z.object({
  height: z.string(),
  length: z.string(),
  width: z.string(),
});

const sawingDetailSchema = z.object({
  block_dimensions: dimensionsSchema,
  dimensional_wastage: z.string(),
  hours: z.string().nullable(),
  id: z.string(),
  ideal_count: z.number().int().nonnegative(),
  input_volume: z.string(),
  kerf: z.string(),
  machine: z.string(),
  notes: z.string(),
  other_loss: z.string(),
  output_area: z.string(),
  output_volume: z.string(),
  piece: z.string(),
  ranges: z.array(
    z.object({ from: z.string(), height: z.string(), length: z.string(), to: z.string() })
  ),
  sawed_in: z.string(),
  sawed_out: z.string(),
  sawing_cost: z.string().nullable(),
  sawing_tariff: z.string().nullable(),
  slab_codes: z.array(z.string()),
  slab_count: z.number().int().nonnegative(),
  source_height_in: z.string(),
  source_length_in: z.string(),
  thickness: z.string(),
  wastage: z.string(),
});

/** The reference the details sheet holds: `SAW-n`, with or without the display `#`. */
const REFERENCE_PATTERN = /^#?SAW-[1-9]\d*$/;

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
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid sawing detail request."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_sawing_detail", { p_reference: reference }),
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
      route: "/api/sawing/detail",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The sawing job could not be loaded.", 500)
    );
  }
  // The read returns no body for a reference that no longer exists.
  if (data === null) {
    return noStore(createErrorResponse("NOT_FOUND", "Sawing job not found.", 404));
  }

  const detail = sawingDetailSchema.safeParse(data);
  if (!detail.success) {
    logDatabaseError({
      error: { message: "get_sawing_detail returned no usable body" },
      method: request.method,
      route: "/api/sawing/detail",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The sawing job could not be loaded.", 500)
    );
  }

  return noStore(createSuccessResponse(mapSawingDetail(detail.data)));
}
