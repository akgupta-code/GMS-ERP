import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import type { ApiResponse } from "@/types/api";

export type SaleBookingRpcAction =
  | "cancel"
  | "create"
  | "customers"
  | "delete"
  | "dispatch"
  | "dispatchRequest"
  | "dispatchReview"
  | "dispatchWithdraw"
  | "get"
  | "list"
  | "review"
  | "save"
  | "totals";

/** The only authorization messages a member sees; every other refusal is generic. */
const VERBATIM_FORBIDDEN = new Set([
  "Only an admin can approve or reject booking changes.",
  "Only an admin can approve or reject dispatch requests.",
  "Only an admin can dispatch directly.",
  "Only the requesting member or an admin can withdraw this dispatch request.",
]);

const unavailableMessages: Record<SaleBookingRpcAction, string> = {
  cancel: "The booking could not be cancelled.",
  create: "The booking could not be saved.",
  customers: "Customers could not be loaded.",
  delete: "The booking could not be deleted.",
  dispatch: "The booking could not be dispatched.",
  dispatchRequest: "The dispatch request could not be recorded.",
  dispatchReview: "The dispatch request could not be reviewed.",
  dispatchWithdraw: "The dispatch request could not be withdrawn.",
  get: "The booking could not be loaded.",
  list: "Bookings could not be loaded.",
  review: "The booking change could not be reviewed.",
  save: "The booking could not be saved.",
  totals: "Booking totals could not be loaded.",
};

/**
 * SQLSTATE contract for sale bookings: `42501` not authorized, `22023` validation (the message is the
 * database's, verbatim), `PT409` a stale revision or a reused request id (verbatim), `PT423` a locked
 * customer, `P0002` a missing booking. Anything else is a server error.
 */
export function saleBookingRpcError(
  code: string,
  message: string | undefined,
  action: SaleBookingRpcAction
): NextResponse<ApiResponse<never>> {
  if (code === "42501") {
    return createErrorResponse(
      "FORBIDDEN",
      message !== undefined && VERBATIM_FORBIDDEN.has(message) ? message : "Not authorized.",
      403
    );
  }
  if (code === "22023") {
    return createErrorResponse("VALIDATION_ERROR", message || "Check the booking details.");
  }
  if (code === "PT409") {
    return createErrorResponse(
      "CONFLICT",
      message || "This booking changed. Reopen it before continuing.",
      409
    );
  }
  if (code === "PT423") {
    return createErrorResponse("CONFLICT", message || "This record is in use.", 409);
  }
  if (code === "P0002") {
    return saleBookingNotFoundError();
  }
  return saleBookingUnavailableError(action);
}

export function saleBookingNotFoundError(): NextResponse<ApiResponse<never>> {
  return createErrorResponse("NOT_FOUND", "Booking not found.", 404);
}

/** The server error for a database failure, or a row missing its required fields. */
export function saleBookingUnavailableError(
  action: SaleBookingRpcAction
): NextResponse<ApiResponse<never>> {
  return createErrorResponse("DATABASE_ERROR", unavailableMessages[action], 500);
}
