import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiResponse } from "@/types/api";

export interface MasterRateErrorSpec {
  /** Used for `P0002`, a master that is missing or belongs to another master. */
  notFoundMessage: string;
  /** Used for any other database failure. */
  unavailableMessage: string;
}

/**
 * SQLSTATE contract of the rate functions. `42501` is refused, `22023` is a validation refusal whose
 * database message is user-facing, `PT409` is a stale version or a guard that no longer matches
 * (both keep the database message), `P0002` is a missing master. Anything else is unexpected.
 */
export function masterRateRpcError(
  code: string,
  message: string | undefined,
  spec: MasterRateErrorSpec
): NextResponse<ApiResponse<never>> {
  if (code === "42501") {
    return createErrorResponse("FORBIDDEN", "Administrator access is required.", 403);
  }
  if (code === "22023") {
    return createErrorResponse("VALIDATION_ERROR", message || "Check the rate details.", 400);
  }
  if (code === "PT409") {
    return createErrorResponse(
      "CONFLICT",
      message || "Rates changed since they were loaded. Reload them and try again.",
      409
    );
  }
  if (code === "P0002") {
    return createErrorResponse("NOT_FOUND", spec.notFoundMessage, 404);
  }
  return createErrorResponse("DATABASE_ERROR", spec.unavailableMessage, 500);
}
