import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiResponse } from "@/types/api";

export type DressingRpcAction = "create" | "update";

/** Raised by `app_private.assert_request_not_deleted` when a deleted entry's request id is replayed. */
const DELETED_RECORD_MESSAGE = "This record was deleted. Discard this draft and start a new one.";

/**
 * SQLSTATE contract for dressing entries:
 * `42501` unauthorized, `22023` validation (message is user-facing, including the history
 * pass's `#DRS-n: …`), `PT409` stale version or a reused request id, `P0002` missing entry,
 * `23505` duplicate, `23503` referenced record.
 */
export function dressingRpcError(
  code: string,
  message: string | undefined,
  action: DressingRpcAction
): NextResponse<ApiResponse<never>> {
  if (code === "42501") {
    return createErrorResponse("FORBIDDEN", "Not authorized to save this dressing entry.", 403);
  }
  if (code === "22023") {
    return createErrorResponse("VALIDATION_ERROR", message || "Check the dressing details.");
  }
  if (code === "PT409") {
    if (action === "create" && message === DELETED_RECORD_MESSAGE) {
      return createErrorResponse("CONFLICT", DELETED_RECORD_MESSAGE, 409);
    }
    return createErrorResponse(
      "CONFLICT",
      action === "update"
        ? "This dressing entry changed elsewhere. Reload it before saving."
        : "This dressing request was already used with different data. Check the list before starting another entry.",
      409
    );
  }
  if (code === "P0002") {
    return createErrorResponse("NOT_FOUND", "Dressing entry not found.", 404);
  }
  if (code === "23505") {
    return createErrorResponse(
      "CONFLICT",
      "An output piece code is already assigned. Add a new piece to use the next number.",
      409
    );
  }
  if (code === "23503") {
    return createErrorResponse(
      "CONFLICT",
      "A selected block, piece, or machine is no longer available.",
      409
    );
  }
  if (
    code === "22003" ||
    code === "22007" ||
    code === "22008" ||
    code === "22P02" ||
    code === "23514"
  ) {
    return createErrorResponse("VALIDATION_ERROR", message || "Check the dressing details.");
  }
  return createErrorResponse("DATABASE_ERROR", "Dressing entry could not be saved.", 500);
}
