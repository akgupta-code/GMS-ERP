import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const saleBookingFilterOptionsRowSchema = z.object({
  colours: z.array(z.string()),
  customers: z.array(z.string()),
  pricing: z.array(z.string()),
  quarries: z.array(z.string()),
});

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === new URL(request.url).origin && hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

function hasExpectedUser(request: Request, userId: string): boolean {
  return request.headers.get("X-Expected-User-Id") === userId;
}

export async function GET(request: Request) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  const params = new URL(request.url).searchParams;
  if ([...params.keys()].length > 0) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid booking filter parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("sale_booking_filter_options"),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "sale_booking_filter_options returned no data" },
      method: request.method,
      route: "/api/sale-bookings/filter-options",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Booking filters could not be loaded.", 500)
    );
  }

  const row = saleBookingFilterOptionsRowSchema.safeParse((data as unknown[])[0]);
  if (!row.success) {
    logDatabaseError({
      error: { message: "sale_booking_filter_options returned no usable row" },
      method: request.method,
      route: "/api/sale-bookings/filter-options",
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "Booking filters could not be loaded.", 500)
    );
  }
  return noStore(
    createSuccessResponse({
      colours: row.data.colours,
      customers: row.data.customers,
      pricing: row.data.pricing,
      quarries: row.data.quarries,
    })
  );
}
