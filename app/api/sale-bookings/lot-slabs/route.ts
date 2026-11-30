import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { type BookingLotSlabsRow, toBookingLotSlabs } from "@/lib/mappers/sale-booking";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const NUMBER = /^[1-9]\d*$/;
const ROUTE = "/api/sale-bookings/lot-slabs";

const lotSlabsSchema = z.object({
  lot_id: z.uuid(),
  lot_number: z.number().int().positive(),
  material: z.string(),
  name: z.string(),
  slabs: z.array(
    z.object({
      code: z.string(),
      height: z.string(),
      length: z.string(),
      reserved: z.boolean(),
      slab_id: z.uuid(),
      status: z.string(),
      thickness: z.string(),
    })
  ),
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

/** One `LOT-n` number from the query, or null when the value is not a positive safe integer. */
function numberParam(value: string | null): number | null {
  return value !== null && NUMBER.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value)
    : null;
}

/**
 * One picked lot's member slabs, read when the lot is picked. `booking` scopes the reservation flag
 * to the booking being edited; without it, any active reservation counts.
 */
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
  if (
    [...params.keys()].some((key) => key !== "lot" && key !== "booking") ||
    params.getAll("lot").length > 1 ||
    params.getAll("booking").length > 1
  ) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid booking lot slab parameters."));
  }
  const lotNumber = numberParam(params.get("lot"));
  const bookingText = params.get("booking");
  const bookingNumber = bookingText === null ? null : numberParam(bookingText);
  if (lotNumber === null || (bookingText !== null && bookingNumber === null)) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid booking lot slab parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("booking_lot_slabs", {
      p_booking_number: bookingNumber,
      p_lot_number: lotNumber,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The lot could not be loaded.", 500));
  }

  // The read answers null for a lot that no longer exists.
  if (data === null) return noStore(createErrorResponse("NOT_FOUND", "Lot not found.", 404));
  const lot = lotSlabsSchema.safeParse(data);
  if (!lot.success) {
    logDatabaseError({
      error: { message: "booking_lot_slabs returned no usable body" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(createErrorResponse("DATABASE_ERROR", "The lot could not be loaded.", 500));
  }
  return noStore(createSuccessResponse(toBookingLotSlabs(lot.data as BookingLotSlabsRow)));
}
