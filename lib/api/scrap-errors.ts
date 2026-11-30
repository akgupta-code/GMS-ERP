import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiResponse } from "@/types/api";

/**
 * SQLSTATE contract for the scrap ledger: `42501` unauthorized, `22023` validation (the message
 * is user-facing, including the unprefixed ledger messages), `PT409` a reused request id,
 * `P0002` a missing record.
 */
export function scrapRpcError(
  code: string,
  message: string | undefined
): NextResponse<ApiResponse<never>> {
  if (code === "42501") {
    return createErrorResponse("FORBIDDEN", "Not authorized to record this scrap.", 403);
  }
  if (code === "22023") {
    return createErrorResponse("VALIDATION_ERROR", message || "Check the selected slabs.");
  }
  if (code === "PT409") {
    return createErrorResponse(
      "CONFLICT",
      "This request was already used with different scrap data. Check the list before recording another.",
      409
    );
  }
  if (code === "P0002") {
    return createErrorResponse("NOT_FOUND", "Scrap entry not found.", 404);
  }
  return createErrorResponse("DATABASE_ERROR", "Scrap could not be recorded.", 500);
}
