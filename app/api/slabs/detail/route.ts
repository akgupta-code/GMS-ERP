import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapSlabDetail } from "@/lib/mappers/production-detail";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const slabDetailSchema = z.object({
  area: z.string(),
  cost: z.string().nullable(),
  dimensional_wastage: z.string(),
  full_face_volume: z.string(),
  height: z.string(),
  id: z.string(),
  length: z.string(),
  notes: z.string(),
  piece: z.string(),
  quarry: z.string(),
  source_height_in: z.string(),
  source_length_in: z.string(),
  status: z.enum(["In lot", "Reserved", "Processing", "Sold", "Scrapped"]),
  thickness: z.string(),
  volume: z.string(),
});

/** The code the details sheet holds, `#?<piece code>-S<n>`, the same shape `formatFactoryCode` reads. */
const REFERENCE_PATTERN = /^#?[A-Z][A-Z0-9]*-[0-9]+(-[0-9]{2})?(\/[0-9]+)?(-S[0-9]+)?$/;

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
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid slab detail request."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_slab_detail", { p_reference: reference }),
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
      route: "/api/slabs/detail",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The slab could not be loaded.", 500));
  }
  // The read returns no body for a code that no longer exists.
  if (data === null) {
    return noStore(createErrorResponse("NOT_FOUND", "Slab not found.", 404));
  }

  const detail = slabDetailSchema.safeParse(data);
  if (!detail.success) {
    logDatabaseError({
      error: { message: "get_slab_detail returned no usable body" },
      method: request.method,
      route: "/api/slabs/detail",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The slab could not be loaded.", 500));
  }

  return noStore(createSuccessResponse(mapSlabDetail(detail.data)));
}
