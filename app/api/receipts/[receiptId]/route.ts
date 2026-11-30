import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { receiptRpcError } from "@/lib/api/receipt-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { receiptCode, receiptToPayload } from "@/lib/mappers/receipt";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { receiptUpdateSchema } from "@/lib/validations/receipt-input";

const MAX_BODY_BYTES = 1_048_576;

interface ReceiptRouteContext {
  params: Promise<{ receiptId: string }>;
}

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function PATCH(request: Request, { params }: ReceiptRouteContext) {
  if (!hasSameOrigin(request) || request.headers.get("origin") !== new URL(request.url).origin) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }
  // Any active member may edit a receipt.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { receiptId } = await params;
  if (!z.uuid().safeParse(receiptId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Receipt not found.", 404));
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Receipt request is too large.", 413));
  const parsed = receiptUpdateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid receipt.")
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("update_receipt", {
    p_expected_version: parsed.data.expectedVersion,
    p_payload: receiptToPayload(parsed.data),
    p_receipt_id: receiptId,
  });
  if (error) {
    return logDatabaseFailure(noStore(receiptRpcError(error.code, error.message, "update")), {
      error,
      method: request.method,
      route: "/api/receipts/[receiptId]",
      userId: authorization.session.userId,
    });
  }

  const result = data?.[0];
  if (
    !(
      result &&
      z.uuid().safeParse(result.receipt_id).success &&
      Number.isSafeInteger(result.receipt_number) &&
      Number.isSafeInteger(result.version)
    )
  ) {
    logDatabaseError({
      error: { message: "update_receipt returned no usable row" },
      method: request.method,
      route: "/api/receipts/[receiptId]",
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "Receipt could not be saved.", 500));
  }
  return noStore(
    createSuccessResponse({
      receiptCode: receiptCode(result.receipt_number),
      receiptId: result.receipt_id,
      receiptNumber: result.receipt_number,
      version: result.version,
    })
  );
}
