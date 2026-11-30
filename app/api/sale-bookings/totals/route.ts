import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { saleBookingRpcError, saleBookingUnavailableError } from "@/lib/api/sale-booking-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { type SaleBookingTotalsRow, toSaleBookingTotals } from "@/lib/mappers/sale-booking";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  if (request.headers.get("origin") !== null) return hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/** Unfiltered totals of active bookings; receivables are withheld from employees by the database. */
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
  const { data, error } = await supabase.rpc("get_sale_booking_totals");
  if (error) {
    return logDatabaseFailure(noStore(saleBookingRpcError(error.code, error.message, "totals")), {
      error,
      method: request.method,
      route: "/api/sale-bookings/totals",
      userId: authorization.session.userId,
    });
  }

  const totals = toSaleBookingTotals((data as unknown as SaleBookingTotalsRow[] | null)?.[0]);
  if (!totals) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("totals")), {
      error: { message: "get_sale_booking_totals returned no usable row" },
      method: request.method,
      route: "/api/sale-bookings/totals",
      userId: authorization.session.userId,
    });
  }
  return noStore(createSuccessResponse(totals));
}
