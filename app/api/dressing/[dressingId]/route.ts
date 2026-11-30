import { z } from "zod";
import { dressingRpcError } from "@/lib/api/dressing-errors";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { dressingCode, dressingToPayload } from "@/lib/mappers/dressing";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { dressingUpdateSchema } from "@/lib/validations/dressing-input";

const MAX_BODY_BYTES = 1_048_576;

interface DressingRouteContext {
  params: Promise<{ dressingId: string }>;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function PATCH(request: Request, { params }: DressingRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Any active member may edit a dressing entry.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { dressingId } = await params;
  if (!z.uuid().safeParse(dressingId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Dressing entry not found.", 404));
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Dressing request is too large.", 413));
  const parsed = dressingUpdateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid dressing."
      )
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("update_dressing", {
    p_dressing_id: dressingId,
    p_expected_version: parsed.data.expectedVersion,
    p_payload: dressingToPayload(parsed.data),
  });
  if (error) {
    return logDatabaseFailure(noStore(dressingRpcError(error.code, error.message, "update")), {
      error,
      method: request.method,
      route: "/api/dressing/[dressingId]",
      userId: authorization.session.userId,
    });
  }

  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.dressing_id).success &&
      Number.isSafeInteger(result.dressing_number) &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "update_dressing returned no usable row" },
      method: request.method,
      route: "/api/dressing/[dressingId]",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Dressing entry could not be saved.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      dressingCode: dressingCode(result.dressing_number),
      dressingId: result.dressing_id,
      dressingNumber: result.dressing_number,
      version: result.version,
    })
  );
}
