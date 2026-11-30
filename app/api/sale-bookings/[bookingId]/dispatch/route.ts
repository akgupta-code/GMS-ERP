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
import { toSaleBookingDispatched } from "@/lib/mappers/sale-booking";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { saleBookingDispatchSchema } from "@/lib/validations/sale-booking-input";

interface SaleBookingDispatchRouteContext {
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

/** Administrators only; an employee's dispatch is a request an administrator reviews. */
export async function POST(request: Request, { params }: SaleBookingDispatchRouteContext) {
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
  const parsed = saleBookingDispatchSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid dispatch."
      )
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("dispatch_sale_booking", {
    p_booking_id: bookingId,
    p_dispatched_on: parsed.data.dispatchedOn,
    p_expected_revision: parsed.data.expectedRevision,
    p_request_id: parsed.data.requestId,
    p_slab_ids: parsed.data.slabIds,
  });
  if (error) {
    return logDatabaseFailure(noStore(saleBookingRpcError(error.code, error.message, "dispatch")), {
      error,
      method: request.method,
      route: "/api/sale-bookings/[bookingId]/dispatch",
      userId: authorization.session.userId,
    });
  }

  const dispatched = toSaleBookingDispatched(data?.[0]);
  if (!dispatched) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("dispatch")), {
      error: { message: "dispatch_sale_booking returned no usable row" },
      method: request.method,
      route: "/api/sale-bookings/[bookingId]/dispatch",
      userId: authorization.session.userId,
    });
  }
  return noStore(createSuccessResponse(dispatched));
}
