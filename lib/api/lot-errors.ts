import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiResponse } from "@/types/api";

export type LotRpcAction = "add" | "create" | "transfer" | "update";

interface LotErrorSpec {
  forbiddenMessage: string;
  notFoundMessage: string;
  /** `PT409` on a create, add or transfer can only be a reused request id. */
  reusedRequestMessage: string;
  staleMessage: string;
  unavailableMessage: string;
  validationFallback: string;
}

const specs: Record<LotRpcAction, LotErrorSpec> = {
  add: {
    forbiddenMessage: "Not authorized to add slabs to this lot.",
    notFoundMessage: "Lot not found.",
    reusedRequestMessage:
      "This request was already used to add different slabs. Check the lot before adding slabs again.",
    staleMessage: "This lot changed elsewhere. Reload it before saving.",
    unavailableMessage: "Slabs could not be added to this lot.",
    validationFallback: "Check the selected slabs.",
  },
  create: {
    forbiddenMessage: "Not authorized to save this lot.",
    notFoundMessage: "Lot not found.",
    reusedRequestMessage:
      "This lot request was already used with different data. Check the list before creating another lot.",
    staleMessage: "This lot changed elsewhere. Reload it before saving.",
    unavailableMessage: "Lot could not be saved.",
    validationFallback: "Check the lot details.",
  },
  transfer: {
    forbiddenMessage: "Not authorized to move slabs between lots.",
    notFoundMessage: "Lot not found.",
    reusedRequestMessage:
      "This request was already used to move different slabs. Check both lots before moving slabs again.",
    staleMessage: "This lot changed elsewhere. Reload it before saving.",
    unavailableMessage: "Slabs could not be moved between lots.",
    validationFallback: "Check the selected slabs.",
  },
  update: {
    forbiddenMessage: "Not authorized to save this lot.",
    notFoundMessage: "Lot not found.",
    reusedRequestMessage: "This lot request was already used with different data.",
    staleMessage: "This lot changed elsewhere. Reload it before saving.",
    unavailableMessage: "Lot could not be saved.",
    validationFallback: "Check the lot details.",
  },
};

/**
 * SQLSTATE contract for inventory lots:
 * `42501` unauthorized, `22023` validation (the message is user-facing, including the history
 * pass's `#LOT-n: …` and unprefixed scrap-ledger messages), `PT409` stale version or a reused
 * request id, `P0002` missing lot, `PT423` a locked master identity.
 */
export function lotRpcError(
  code: string,
  message: string | undefined,
  action: LotRpcAction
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
      action === "update" ? spec.staleMessage : spec.reusedRequestMessage,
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
