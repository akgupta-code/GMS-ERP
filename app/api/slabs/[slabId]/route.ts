import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { sawingRpcError } from "@/lib/api/sawing-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { slabToPayload } from "@/lib/mappers/sawing";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { slabUpdateSchema } from "@/lib/validations/sawing-input";

const MAX_BODY_BYTES = 1_048_576;

interface SlabRouteContext {
  params: Promise<{ slabId: string }>;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function PATCH(request: Request, { params }: SlabRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Any active member may re-measure a slab.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { slabId } = await params;
  if (!z.uuid().safeParse(slabId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Slab not found.", 404));
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Slab request is too large.", 413));
  const parsed = slabUpdateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid slab.")
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("update_slab", {
    p_expected_version: parsed.data.expectedVersion,
    p_payload: slabToPayload(parsed.data),
    p_slab_id: slabId,
  });
  if (error) {
    return logDatabaseFailure(noStore(sawingRpcError(error.code, error.message, "slabUpdate")), {
      error,
      method: request.method,
      route: "/api/slabs/[slabId]",
      userId: authorization.session.userId,
    });
  }

  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.slab_id).success &&
      typeof result.code === "string" &&
      result.code.length > 0 &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "update_slab returned no usable row" },
      method: request.method,
      route: "/api/slabs/[slabId]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Slab could not be saved.", 500));
  }
  return noStore(
    createSuccessResponse({
      code: result.code,
      slabId: result.slab_id,
      version: result.version,
    })
  );
}
