import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { optionPage, parseOptionQuery } from "@/lib/api/option-query";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import {
  mapSaleBookingLotCandidates,
  type SaleBookingLotCandidateRow,
} from "@/lib/mappers/sale-booking";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const BOOKING_NUMBER = /^[1-9]\d*$/;
const ROUTE = "/api/sale-bookings/lot-candidates";

const candidateRowSchema = z.object({
  available_area_sqft: z.string(),
  available_slabs: z.number().int().nonnegative(),
  lot_id: z.uuid(),
  lot_number: z.number().int().positive(),
  material: z.string(),
  name: z.string(),
  reserved_slabs: z.number().int().nonnegative(),
  total_count: z.number().int().nonnegative(),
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

/**
 * The booking lot picker's page read. `search`, `page` and `pageSize` are the shared picker's own
 * parameters; `booking` is this picker's extra one, so a booking being edited keeps its own
 * reservations. The shared parser judges everything else.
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
  const bookingText = params.get("booking");
  if (
    params.getAll("booking").length > 1 ||
    (bookingText !== null &&
      !(BOOKING_NUMBER.test(bookingText) && Number.isSafeInteger(Number(bookingText))))
  ) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid booking lot candidate parameters.")
    );
  }
  const optionParams = new URLSearchParams(params);
  optionParams.delete("booking");
  const query = parseOptionQuery(optionParams);
  if (query === null) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "Invalid booking lot candidate parameters.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("booking_lot_candidates", {
      p_booking_number: bookingText === null ? null : Number(bookingText),
      p_page: query.page,
      p_page_size: query.pageSize,
      p_search: query.search,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error || data === null) {
    logDatabaseError({
      error: error ?? { message: "booking_lot_candidates returned no data" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The lot candidates could not be loaded.", 500)
    );
  }

  const rows = z.array(candidateRowSchema).safeParse(data);
  if (!rows.success) {
    logDatabaseError({
      error: { message: "booking_lot_candidates returned no usable rows" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The lot candidates could not be loaded.", 500)
    );
  }
  const page = mapSaleBookingLotCandidates(rows.data as SaleBookingLotCandidateRow[]);
  if (page === null) {
    logDatabaseError({
      error: { message: "booking_lot_candidates returned an unusable area" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return noStore(
      createErrorResponse("DATABASE_ERROR", "The lot candidates could not be loaded.", 500)
    );
  }
  return noStore(createSuccessResponse(optionPage(page.rows, page.total)));
}
