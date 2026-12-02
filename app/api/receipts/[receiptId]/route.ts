import { z } from "zod";
import { logDatabaseError, logDatabaseFailure } from "@/lib/api/log-database-error";
import { type MasterErrorSpec, masterRpcError } from "@/lib/api/master-errors";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { receiptRpcError } from "@/lib/api/receipt-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { receiptCode, receiptToPayload } from "@/lib/mappers/receipt";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { receiptUpdateSchema } from "@/lib/validations/receipt-input";
import { versionSchema } from "@/lib/validations/version";

const MAX_BODY_BYTES = 1_048_576;

interface ReceiptRouteContext {
  params: Promise<{ receiptId: string }>;
}

const deleteErrorSpec: MasterErrorSpec = {
  deleteInUseMessage: "This receipt is used by factory entries and cannot be deleted.",
  duplicateMessage: "A receipt with this reference already exists.",
  identityMessage: "This receipt is in use and cannot be changed.",
  notFoundMessage: "Receipt not found.",
  noun: "receipt",
  unavailableMessage: "Receipt could not be deleted.",
};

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

/** Administrator only; `delete_receipt` runs the same guard and leaf test as the table's flag. */
export async function DELETE(request: Request, { params }: ReceiptRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { receiptId } = await params;
  if (!z.uuid().safeParse(receiptId).success) {
    return noStore(createErrorResponse("NOT_FOUND", "Receipt not found.", 404));
  }

  const search = new URL(request.url).searchParams;
  const versions = search.getAll("version");
  if ([...search.keys()].some((key) => key !== "version") || versions.length !== 1) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected receipt version is required.")
    );
  }
  const version = versionSchema.safeParse(versions[0]);
  if (!version.success) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected receipt version is required.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_receipt", {
    p_expected_version: version.data,
    p_receipt_id: receiptId,
  });
  if (deleteError) {
    return logDatabaseFailure(
      noStore(masterRpcError(deleteError.code, deleteError.message, deleteErrorSpec, "delete")),
      {
        error: deleteError,
        method: request.method,
        route: "/api/receipts/[receiptId]",
        userId: authorization.session.userId,
      }
    );
  }

  return noStore(createSuccessResponse(null));
}
