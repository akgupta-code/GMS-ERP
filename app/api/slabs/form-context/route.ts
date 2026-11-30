import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { formContextSchema, mapFactoryFormContext } from "@/lib/mappers/factory-form-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/** A slab code such as `DS-2-26/1-S1`, with or without the display `#`. */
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
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid slab form request."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_slab_form_context", {
      p_reference: reference,
    }),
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
      route: "/api/slabs/form-context",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The slab form could not be loaded.", 500)
    );
  }
  // The read returns no body for a reference that no longer exists.
  if (data === null) {
    return noStore(createErrorResponse("NOT_FOUND", "Slab not found.", 404));
  }

  const context = formContextSchema.safeParse(data);
  if (!context.success) {
    logDatabaseError({
      error: { message: "get_slab_form_context returned no usable body" },
      method: request.method,
      route: "/api/slabs/form-context",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The slab form could not be loaded.", 500)
    );
  }

  return noStore(createSuccessResponse(mapFactoryFormContext(context.data, { slabs: true })));
}
