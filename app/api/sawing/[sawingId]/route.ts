import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { sawingRpcError } from "@/lib/api/sawing-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { sawingCode, sawingToPayload } from "@/lib/mappers/sawing";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sawingUpdateSchema } from "@/lib/validations/sawing-input";

const MAX_BODY_BYTES = 1_048_576;

interface SawingRouteContext {
  params: Promise<{ sawingId: string }>;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function PATCH(request: Request, { params }: SawingRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Any active member may edit a sawing job.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { sawingId } = await params;
  if (!z.uuid().safeParse(sawingId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Sawing job not found.", 404));
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Sawing request is too large.", 413));
  const parsed = sawingUpdateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid sawing.")
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("update_sawing", {
    p_expected_version: parsed.data.expectedVersion,
    p_payload: sawingToPayload(parsed.data),
    p_sawing_id: sawingId,
  });
  if (error) {
    return logDatabaseFailure(noStore(sawingRpcError(error.code, error.message, "update")), {
      error,
      method: request.method,
      route: "/api/sawing/[sawingId]",
      userId: authorization.session.userId,
    });
  }

  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.sawing_id).success &&
      Number.isSafeInteger(result.sawing_number) &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "update_sawing returned no usable row" },
      method: request.method,
      route: "/api/sawing/[sawingId]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Sawing job could not be saved.", 500));
  }
  return noStore(
    createSuccessResponse({
      sawingCode: sawingCode(result.sawing_number),
      sawingId: result.sawing_id,
      sawingNumber: result.sawing_number,
      version: result.version,
    })
  );
}
