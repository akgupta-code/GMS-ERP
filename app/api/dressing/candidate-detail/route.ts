import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { formContextSchema, mapFactoryFormContext } from "@/lib/mappers/factory-form-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ROUTE = "/api/dressing/candidate-detail";
/** A block code (`PQ-2-26`) or a dressed piece code (`PQ-2-26/1`), with or without its `#`. */
const CODE_PATTERN = /^#?[A-Z][A-Z0-9]*-[0-9]+(-[0-9]{2})?(\/[0-9]+)?$/;

const detailIdentitySchema = z.object({
  code: z.string(),
  kind: z.enum(["block", "piece"]),
  used_by_sawing: z.boolean(),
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

/** One picked source's own rows: its block's purchase row, receipt lines, entries and jobs. */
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
  const code = params.get("code");
  if (
    [...params.keys()].some((key) => key !== "code") ||
    params.getAll("code").length !== 1 ||
    code === null ||
    !CODE_PATTERN.test(code)
  ) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid dressing candidate parameters.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("dressing_candidate_detail", { p_code: code }),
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
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The dressing source could not be loaded.", 500)
    );
  }

  // The read answers null for a code that is neither a block nor a dressed piece.
  if (data === null) {
    return noStore(createErrorResponse("NOT_FOUND", "Dressing source not found.", 404));
  }
  const identity = detailIdentitySchema.safeParse(data);
  const context = formContextSchema.safeParse(data);
  if (!(identity.success && context.success)) {
    logDatabaseError({
      error: { message: "dressing_candidate_detail returned no usable body" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The dressing source could not be loaded.", 500)
    );
  }

  return noStore(
    createSuccessResponse({
      code: identity.data.code,
      context: mapFactoryFormContext(context.data),
      kind: identity.data.kind,
      usedBySawing: identity.data.used_by_sawing,
    })
  );
}
