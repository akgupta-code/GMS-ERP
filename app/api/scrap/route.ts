import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { scrapRpcError } from "@/lib/api/scrap-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { scrapCode, scrapToPayload } from "@/lib/mappers/scrap";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { scrapRecordSchema } from "@/lib/validations/scrap-input";

// `app_private.parse_scrap_payload` refuses a payload above 1 MiB, so the route caps the body
// at the same size and answers 413 before parsing.
const MAX_BODY_BYTES = 1_048_576;

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function hasExpectedUser(request: Request, userId: string): boolean {
  return request.headers.get("X-Expected-User-Id") === userId;
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Employees may record scrap, so this is a member write; the membership
  // check still enforces the account's MFA requirement.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Scrap request is too large.", 413));
  const parsed = scrapRecordSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid scrap.")
    );

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("record_scrap", {
    p_payload: scrapToPayload(parsed.data),
    p_request_id: parsed.data.requestId,
  });
  if (error) {
    return logDatabaseFailure(noStore(scrapRpcError(error.code, error.message)), {
      error,
      method: request.method,
      route: "/api/scrap",
      userId: authorization.session.userId,
    });
  }
  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.scrap_id).success &&
      Number.isSafeInteger(result.scrap_number)
    )
  ) {
    logDatabaseError({
      error: { message: "record_scrap returned no usable row" },
      method: request.method,
      route: "/api/scrap",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Scrap could not be recorded.", 500));
  }
  return noStore(
    createSuccessResponse(
      {
        scrapCode: scrapCode(result.scrap_number),
        scrapId: result.scrap_id,
        scrapNumber: result.scrap_number,
      },
      200
    )
  );
}
