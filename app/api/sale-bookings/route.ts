import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { saleBookingRpcError, saleBookingUnavailableError } from "@/lib/api/sale-booking-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { saleBookingDraftToPayload, toSaleBookingSaved } from "@/lib/mappers/sale-booking";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { saleBookingCreateSchema } from "@/lib/validations/sale-booking-input";

// A booking write carries up to 1,000 lines and lot prices, so the cap is 4 MiB.
const MAX_BODY_BYTES = 4_194_304;

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function hasExpectedUser(request: Request, userId: string): boolean {
  return request.headers.get("X-Expected-User-Id") === userId;
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  // Any active member may start a booking; an employee's booking is saved directly.
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return noStore(createErrorResponse("VALIDATION_ERROR", "Booking request is too large.", 413));
  const parsed = saleBookingCreateSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid booking.")
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("save_sale_booking", {
    p_booking_id: null,
    p_expected_revision: null,
    p_payload: saleBookingDraftToPayload(parsed.data),
    p_request_id: parsed.data.requestId,
  });
  if (error) {
    return logDatabaseFailure(noStore(saleBookingRpcError(error.code, error.message, "create")), {
      error,
      method: request.method,
      route: "/api/sale-bookings",
      userId: authorization.session.userId,
    });
  }

  const saved = toSaleBookingSaved(data?.[0]);
  if (!saved) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("create")), {
      error: { message: "save_sale_booking returned no usable row" },
      method: request.method,
      route: "/api/sale-bookings",
      userId: authorization.session.userId,
    });
  }
  return noStore(createSuccessResponse(saved));
}
