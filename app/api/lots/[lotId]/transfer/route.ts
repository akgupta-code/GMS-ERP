import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { lotRpcError } from "@/lib/api/lot-errors";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { lotSlabsTransferSchema } from "@/lib/validations/lot-input";

interface LotTransferRouteContext {
  params: Promise<{ lotId: string }>;
}

// Slab codes and a destination id only, so the add/move bodies keep the smaller cap.
const MAX_BODY_BYTES = 1_048_576;

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/** `lotId` is the source lot; the destination travels in the body. */
export async function POST(request: Request, { params }: LotTransferRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Any active member may move slabs.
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
  const parsed = lotSlabsTransferSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid slabs.")
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("transfer_lot_slabs", {
    p_destination_lot_id: parsed.data.destinationLotId,
    p_request_id: parsed.data.requestId,
    p_slab_codes: parsed.data.slabCodes,
    p_source_lot_id: lotId,
  });
  if (error) {
    return logDatabaseFailure(noStore(lotRpcError(error.code, error.message, "transfer")), {
      error,
      method: request.method,
      route: "/api/lots/[lotId]/transfer",
      userId: authorization.session.userId,
    });
  }

  const result = data?.[0];
  if (
    !(
      result &&
      typeof result.source_code === "string" &&
      typeof result.destination_code === "string" &&
      Number.isSafeInteger(result.moved_count)
    )
  ) {
    logDatabaseError({
      error: { message: "transfer_lot_slabs returned no usable row" },
      method: request.method,
      route: "/api/lots/[lotId]/transfer",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Slabs could not be moved between lots.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      destinationCode: result.destination_code,
      movedCount: result.moved_count,
      sourceCode: result.source_code,
    })
  );
}
