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
import { toSaleBookingDispatchReviewed } from "@/lib/mappers/sale-booking";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { saleBookingDispatchReviewSchema } from "@/lib/validations/sale-booking-input";

interface SaleBookingDispatchReviewRouteContext {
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

/** Administrator only; the database refuses an employee and writes the load on approval. */
export async function POST(request: Request, { params }: SaleBookingDispatchReviewRouteContext) {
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
  const parsed = saleBookingDispatchReviewSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid dispatch review."
      )
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("review_sale_dispatch", {
    p_approve: parsed.data.approve,
    p_booking_id: bookingId,
    p_expected_revision: parsed.data.expectedRevision,
  });
  if (error) {
    return logDatabaseFailure(
      noStore(saleBookingRpcError(error.code, error.message, "dispatchReview")),
      {
        error,
        method: request.method,
        route: "/api/sale-bookings/[bookingId]/dispatch-request/review",
        userId: authorization.session.userId,
      }
    );
  }

  const reviewed = toSaleBookingDispatchReviewed(data?.[0]);
  if (!reviewed) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("dispatchReview")), {
      error: { message: "review_sale_booking_dispatch returned no usable row" },
      method: request.method,
      route: "/api/sale-bookings/[bookingId]/dispatch-request/review",
      userId: authorization.session.userId,
    });
  }
  return noStore(createSuccessResponse(reviewed));
}
