import { after } from "next/server";
import { z } from "zod";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import {
  saleBookingNotFoundError,
  saleBookingRpcError,
  saleBookingUnavailableError,
} from "@/lib/api/sale-booking-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { toSaleBookingDispatchRequested } from "@/lib/mappers/sale-booking";
import { sendApprovalNotification } from "@/lib/push/send-approval-notification";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { saleBookingDispatchRequestSchema } from "@/lib/validations/sale-booking-input";

interface SaleBookingDispatchRequestRouteContext {
  params: Promise<{ bookingId: string }>;
}

const MAX_BODY_BYTES = 1_048_576;

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function hasExpectedUser(request: Request, userId: string): boolean {
  return request.headers.get("X-Expected-User-Id") === userId;
}

/** Any active member records a request; the load is written only when an administrator approves it. */
export async function POST(request: Request, { params }: SaleBookingDispatchRequestRouteContext) {
  if (!hasSameOrigin(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { bookingId } = await params;
  if (!z.uuid().safeParse(bookingId).success) return noStore(saleBookingNotFoundError());

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Booking request is too large.", 413));
  const parsed = saleBookingDispatchRequestSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid dispatch request."
      )
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("request_sale_dispatch", {
    p_booking_id: bookingId,
    p_expected_revision: parsed.data.expectedRevision,
    p_request_id: parsed.data.requestId,
    p_slab_ids: parsed.data.slabIds,
  });
  if (error) {
    return logDatabaseFailure(
      noStore(saleBookingRpcError(error.code, error.message, "dispatchRequest")),
      {
        error,
        method: request.method,
        route: "/api/sale-bookings/[bookingId]/dispatch-request",
        userId: authorization.session.userId,
      }
    );
  }

  const requested = toSaleBookingDispatchRequested(data?.[0]);
  if (!requested) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("dispatchRequest")), {
      error: { message: "request_sale_booking_dispatch returned no usable row" },
      method: request.method,
      route: "/api/sale-bookings/[bookingId]/dispatch-request",
      userId: authorization.session.userId,
    });
  }
  // True only when this call created the request; an idempotent retry after approval answers false.
  if (requested.pendingDispatch) {
    after(() =>
      sendApprovalNotification({
        actingUserId: authorization.session.userId,
        bookingNumber: requested.bookingNumber,
        kind: "dispatch-request",
      })
    );
  }
  return noStore(createSuccessResponse(requested));
}
