import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { saleBookingRpcError, saleBookingUnavailableError } from "@/lib/api/sale-booking-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { type BookingCustomerRow, toBookingCustomers } from "@/lib/mappers/sale-booking";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  if (request.headers.get("origin") !== null) return hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/**
 * The booking customer picker. Every active member reads it; the database returns only the search
 * fields, never contact positions, contact ids or admin-only columns.
 */
export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("list_booking_customers");
  if (error) {
    return logDatabaseFailure(
      noStore(saleBookingRpcError(error.code, error.message, "customers")),
      {
        error,
        method: request.method,
        route: "/api/booking-customers",
        userId: authorization.session.userId,
      }
    );
  }
  if (!Array.isArray(data)) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("customers")), {
      error: { message: "list_booking_customers returned no rows" },
      method: request.method,
      route: "/api/booking-customers",
      userId: authorization.session.userId,
    });
  }

  return noStore(createSuccessResponse(toBookingCustomers(data as BookingCustomerRow[])));
}
