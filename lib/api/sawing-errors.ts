import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiResponse } from "@/types/api";

export type SawingRpcAction = "create" | "slabUpdate" | "update";

/** Raised by `app_private.assert_request_not_deleted` when a deleted job's request id is replayed. */
const DELETED_RECORD_MESSAGE = "This record was deleted. Discard this draft and start a new one.";

interface SawingErrorSpec {
  forbiddenMessage: string;
  notFoundMessage: string;
  /** `PT409` on a create can only be a reused request id. */
  reusedRequestMessage: string;
  staleMessage: string;
  unavailableMessage: string;
  validationFallback: string;
}

const specs: Record<SawingRpcAction, SawingErrorSpec> = {
  create: {
    forbiddenMessage: "Not authorized to save this sawing job.",
    notFoundMessage: "Sawing job not found.",
    reusedRequestMessage:
      "This sawing request was already used with different data. Check the list before starting another job.",
    staleMessage: "This sawing job changed elsewhere. Reload it before saving.",
    unavailableMessage: "Sawing job could not be saved.",
    validationFallback: "Check the sawing details.",
  },
  slabUpdate: {
    forbiddenMessage: "Not authorized to save this slab.",
    notFoundMessage: "Slab not found.",
    reusedRequestMessage: "This slab request was already used with different data.",
    staleMessage: "This slab changed elsewhere. Reload it before saving.",
    unavailableMessage: "Slab could not be saved.",
    validationFallback: "Check the slab details.",
  },
  update: {
    forbiddenMessage: "Not authorized to save this sawing job.",
    notFoundMessage: "Sawing job not found.",
    reusedRequestMessage: "This sawing request was already used with different data.",
    staleMessage: "This sawing job changed elsewhere. Reload it before saving.",
    unavailableMessage: "Sawing job could not be saved.",
    validationFallback: "Check the sawing details.",
  },
};

/**
 * SQLSTATE contract for sawing jobs and slabs:
 * `42501` unauthorized, `22023` validation (message is user-facing, including the history
 * pass's `#SAW-n: …` and slab-code prefixes), `PT409` stale version or a reused request id,
 * `P0002` missing record, `PT423` a locked master identity.
 */
export function sawingRpcError(
  code: string,
  message: string | undefined,
  action: SawingRpcAction
): NextResponse<ApiResponse<never>> {
  const spec = specs[action];
  if (code === "42501") {
    return createErrorResponse("FORBIDDEN", spec.forbiddenMessage, 403);
  }
  if (code === "22023") {
    return createErrorResponse("VALIDATION_ERROR", message || spec.validationFallback);
  }
  if (code === "PT409") {
    if (action === "create" && message === DELETED_RECORD_MESSAGE) {
      return createErrorResponse("CONFLICT", DELETED_RECORD_MESSAGE, 409);
    }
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
  return createErrorResponse("DATABASE_ERROR", spec.unavailableMessage, 500);
}
