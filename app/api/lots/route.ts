import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { lotRpcError } from "@/lib/api/lot-errors";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { lotCode, lotToPayload } from "@/lib/mappers/lot";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { lotCreateSchema } from "@/lib/validations/lot-input";

// A lot write carries up to five 400,000-character data URLs, so the cap is 4 MiB.
const MAX_BODY_BYTES = 4_194_304;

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
  // Employees may create lots, so this is a member write; the
  // membership check still enforces the account's MFA requirement.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Lot request is too large.", 413));
  const parsed = lotCreateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid lot.")
    );

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("create_lot", {
    p_payload: lotToPayload(parsed.data),
    p_request_id: parsed.data.requestId,
  });
  if (error) {
    return logDatabaseFailure(noStore(lotRpcError(error.code, error.message, "create")), {
      error,
      method: request.method,
      route: "/api/lots",
      userId: authorization.session.userId,
    });
  }
  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.lot_id).success &&
      Number.isSafeInteger(result.lot_number) &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "create_lot returned no usable row" },
      method: request.method,
      route: "/api/lots",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Lot could not be saved.", 500));
  }
  return noStore(
    createSuccessResponse(
      {
        lotCode: lotCode(result.lot_number),
        lotId: result.lot_id,
        lotNumber: result.lot_number,
        version: result.version,
      },
      200
    )
  );
}
