import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiResponse } from "@/types/api";

export type ProcessingRpcAction = "create" | "update";

interface ProcessingErrorSpec {
  /** `23505` from a second request that raced the first insert of the same request id. */
  duplicateMessage: string;
  forbiddenMessage: string;
  notFoundMessage: string;
  /** `PT409` on a create can only be a reused request id. */
  reusedRequestMessage: string;
  staleMessage: string;
  unavailableMessage: string;
  validationFallback: string;
}

const specs: Record<ProcessingRpcAction, ProcessingErrorSpec> = {
  create: {
    duplicateMessage: "This processing request was already saved. Reload the list to see the job.",
    forbiddenMessage: "Not authorized to save this processing job.",
    notFoundMessage: "Processing job not found.",
    reusedRequestMessage:
      "This processing request was already used with different data. Check the list before starting another job.",
    staleMessage: "This processing job changed elsewhere. Reload it before saving.",
    unavailableMessage: "Processing job could not be saved.",
    validationFallback: "Check the processing details.",
  },
  update: {
    duplicateMessage: "This processing job changed while it was saving. Reload it before saving.",
    forbiddenMessage: "Not authorized to save this processing job.",
    notFoundMessage: "Processing job not found.",
    reusedRequestMessage: "This processing request was already used with different data.",
    staleMessage: "This processing job changed elsewhere. Reload it before saving.",
    unavailableMessage: "Processing job could not be saved.",
    validationFallback: "Check the processing details.",
  },
};

/**
 * SQLSTATE contract for processing entries:
 * `42501` unauthorized, `22023` validation (the message is user-facing, including the history
 * pass's `#PRC-n: …` and unprefixed scrap-ledger messages), `PT409` stale version or a reused
 * request id, `P0002` missing record, `PT423` a locked master identity, `23505` the same request
 * id inserted by a second submit that raced the first (the create reads `request_id` and inserts
 * under a unique index without a lock, so a double submit reaches it instead of the `PT409`
 * replay), `23503` a selected line, consumable or slab that went away, and the engine-level
 * input errors a cast can still raise.
 */
export function processingRpcError(
  code: string,
  message: string | undefined,
  action: ProcessingRpcAction
): NextResponse<ApiResponse<never>> {
  const spec = specs[action];
  if (code === "42501") {
    return createErrorResponse("FORBIDDEN", spec.forbiddenMessage, 403);
  }
  if (code === "22023") {
    return createErrorResponse("VALIDATION_ERROR", message || spec.validationFallback);
  }
  if (code === "PT409") {
    return createErrorResponse(
      "CONFLICT",
      action === "create" ? spec.reusedRequestMessage : spec.staleMessage,
      409
    );
  }
  if (code === "P0002") {
    return createErrorResponse("NOT_FOUND", spec.notFoundMessage, 404);
  }
  if (code === "PT423") {
    return createErrorResponse(
      "CONFLICT",
      message ||
        "This record is in use. Keep its name, identity, and units unchanged; rates can still be updated.",
      409
    );
  }
  if (code === "23505") {
    return createErrorResponse("CONFLICT", spec.duplicateMessage, 409);
  }
  if (code === "23503") {
    return createErrorResponse(
      "CONFLICT",
      "A selected processing line, consumable, or slab is no longer available.",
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
    return createErrorResponse("VALIDATION_ERROR", spec.validationFallback);
  }
  return createErrorResponse("DATABASE_ERROR", spec.unavailableMessage, 500);
}
