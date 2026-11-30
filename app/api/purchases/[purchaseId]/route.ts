import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeAdmin } from "@/lib/auth/require-admin";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { purchaseBlockUpdateSchema } from "@/lib/validations/purchase-input";

const MAX_BODY_BYTES = 1_048_576;

interface PurchaseRouteContext {
  params: Promise<{ purchaseId: string }>;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function mapUpdateError(code: string, message: string | undefined) {
  if (code === "42501")
    return createErrorResponse("FORBIDDEN", "Not authorized to edit this purchase.", 403);
  if (code === "P0002")
    return createErrorResponse("NOT_FOUND", "Purchase or block not found.", 404);
  if (code === "PT409")
    return createErrorResponse(
      "CONFLICT",
      "This purchase changed elsewhere. Reload it before saving.",
      409
    );
  if (code === "PT423")
    return createErrorResponse("CONFLICT", message || "This block cannot be changed.", 409);
  if (
    code === "22023" ||
    code === "22003" ||
    code === "22007" ||
    code === "22008" ||
    code === "22P02" ||
    code === "23514" ||
    code === "23503"
  ) {
    return createErrorResponse("VALIDATION_ERROR", message || "Invalid purchase data.");
  }
  return createErrorResponse("DATABASE_ERROR", "Purchase could not be saved.", 500);
}

export async function PATCH(request: Request, { params }: PurchaseRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  const authorization = await authorizeAdmin();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { purchaseId } = await params;
  if (!z.uuid().safeParse(purchaseId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Purchase not found.", 404));
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Purchase request is too large.", 413));
  const parsed = purchaseBlockUpdateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid purchase."
      )
    );
  const input = parsed.data;
  if (input.unit === "CBM" && input.billedQuantity === null) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Enter a valid positive billed quantity (m³).")
    );
  }
  if (input.unit === "Lump sum" && input.billedQuantity !== null) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "A lump-sum block cannot carry a billed quantity.")
    );
  }

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("update_purchase_block", {
    p_billed_quantity: input.billedQuantity,
    p_block_code: input.blockCode,
    p_colour_id: input.colourId,
    p_expected_version: input.expectedVersion,
    p_marked: input.marked,
    p_notes: input.notes,
    p_price: input.price,
    p_purchase_id: purchaseId,
    p_unit: input.unit,
  });
  if (error) {
    return logDatabaseFailure(noStore(mapUpdateError(error.code, error.message)), {
      error,
      method: request.method,
      route: "/api/purchases/[purchaseId]",
      userId: authorization.session.userId,
    });
  }

  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.purchase_id).success &&
      Number.isSafeInteger(result.purchase_number) &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "update_purchase_block returned no usable row" },
      method: request.method,
      route: "/api/purchases/[purchaseId]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Purchase could not be saved.", 500));
  }
  return noStore(
    createSuccessResponse({
      blockCode: result.block_code,
      purchaseId: result.purchase_id,
      purchaseNumber: result.purchase_number,
      version: result.version,
    })
  );
}
