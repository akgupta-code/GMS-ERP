import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { lotRpcError } from "@/lib/api/lot-errors";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { lotSlabsAddSchema } from "@/lib/validations/lot-input";

interface LotSlabsRouteContext {
  params: Promise<{ lotId: string }>;
}

// Slab codes only, so the add/move bodies keep the smaller cap.
const MAX_BODY_BYTES = 1_048_576;

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request, { params }: LotSlabsRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Any active member may add slabs.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { lotId } = await params;
  if (!z.uuid().safeParse(lotId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Lot not found.", 404));
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Lot request is too large.", 413));
  const parsed = lotSlabsAddSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid slabs.")
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("add_lot_slabs", {
    p_lot_id: lotId,
    p_request_id: parsed.data.requestId,
    p_slab_codes: parsed.data.slabCodes,
  });
  if (error) {
    return logDatabaseFailure(noStore(lotRpcError(error.code, error.message, "add")), {
      error,
      method: request.method,
      route: "/api/lots/[lotId]/slabs",
      userId: authorization.session.userId,
    });
  }

  const result = data?.[0];
  if (
    !(result && typeof result.lot_code === "string" && Number.isSafeInteger(result.added_count))
  ) {
    logDatabaseError({
      error: { message: "add_lot_slabs returned no usable row" },
      method: request.method,
      route: "/api/lots/[lotId]/slabs",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Slabs could not be added to this lot.", 500)
    );
  }
  return noStore(
    createSuccessResponse({ addedCount: result.added_count, lotCode: result.lot_code })
  );
}
