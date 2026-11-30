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
import { toSaleBookingCancelled } from "@/lib/mappers/sale-booking";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { saleBookingCancelSchema } from "@/lib/validations/sale-booking-input";

interface SaleBookingCancelRouteContext {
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

/** Any active member may cancel. */
export async function POST(request: Request, { params }: SaleBookingCancelRouteContext) {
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
  const parsed = saleBookingCancelSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid booking.")
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("cancel_sale_booking", {
    p_booking_id: bookingId,
    p_expected_revision: parsed.data.expectedRevision,
  });
  if (error) {
    return logDatabaseFailure(noStore(saleBookingRpcError(error.code, error.message, "cancel")), {
      error,
      method: request.method,
      route: "/api/sale-bookings/[bookingId]/cancel",
      userId: authorization.session.userId,
    });
  }

  const cancelled = toSaleBookingCancelled(data?.[0]);
  if (!cancelled) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("cancel")), {
      error: { message: "cancel_sale_booking returned no usable row" },
      method: request.method,
      route: "/api/sale-bookings/[bookingId]/cancel",
      userId: authorization.session.userId,
    });
  }
  return noStore(createSuccessResponse(cancelled));
}
