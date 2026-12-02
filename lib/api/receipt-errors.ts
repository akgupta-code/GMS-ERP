import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiResponse } from "@/types/api";

export type ReceiptRpcAction = "create" | "update";

/** Raised by `app_private.assert_request_not_deleted` when a deleted record's request id is replayed. */
const DELETED_RECORD_MESSAGE = "This record was deleted. Discard this draft and start a new one.";

/**
 * SQLSTATE contract for receipts:
 * `42501` unauthorized, `22023` validation (message is user-facing), `PT409` stale version
 * or a reused request id, `P0002` missing receipt, `23505` duplicate, `23503` referenced
 * record.
 */
export function receiptRpcError(
  code: string,
  message: string | undefined,
  action: ReceiptRpcAction
): NextResponse<ApiResponse<never>> {
  if (code === "42501") {
    return createErrorResponse("FORBIDDEN", "Not authorized to save this receipt.", 403);
  }
  if (code === "22023") {
    return createErrorResponse("VALIDATION_ERROR", message || "Check the receipt details.");
  }
  if (code === "PT409") {
    if (action === "create" && message === DELETED_RECORD_MESSAGE) {
      return createErrorResponse("CONFLICT", DELETED_RECORD_MESSAGE, 409);
    }
    return createErrorResponse(
      "CONFLICT",
      action === "update"
        ? "This receipt changed elsewhere. Reload it before saving."
        : "This receipt request was already used with different data. Check the list before starting another receipt.",
      409
    );
  }
  if (code === "P0002") {
    return createErrorResponse("NOT_FOUND", "Receipt not found.", 404);
  }
  if (code === "23505" || code === "23503") {
    return createErrorResponse(
      "CONFLICT",
      "A selected block or reference already belongs to another receipt.",
      409
    );
  }
  if (
    code === "22003" ||
    code === "22007" ||
    code === "22008" ||
    code === "22012" ||
    code === "22P02" ||
    code === "23514"
  ) {
    return createErrorResponse("VALIDATION_ERROR", message || "Check the receipt details.");
  }
  return createErrorResponse("DATABASE_ERROR", "Receipt could not be saved.", 500);
}
