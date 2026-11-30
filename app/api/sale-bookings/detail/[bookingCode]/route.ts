import { z } from "zod";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import {
  saleBookingNotFoundError,
  saleBookingRpcError,
  saleBookingUnavailableError,
} from "@/lib/api/sale-booking-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { mapSaleBookingDetail } from "@/lib/mappers/sale-booking-detail";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { saleBookingDetailSchema } from "@/lib/validations/sale-booking-detail";

interface SaleBookingDetailRouteContext {
  params: Promise<{ bookingCode: string }>;
}

const BOOKING_PREFIX = /^#?BKG-/;

const BOOKING_CODE = z
  .string()
  .regex(/^#?BKG-(0*[1-9]\d*)$/)
  .transform((value) => Number(value.replace(BOOKING_PREFIX, "")));

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function isSameOriginRead(request: Request): boolean {
  if (request.headers.get("origin") !== null) return hasSameOrigin(request);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

function hasExpectedUser(request: Request, userId: string): boolean {
  return request.headers.get("X-Expected-User-Id") === userId;
}

export async function GET(request: Request, { params }: SaleBookingDetailRouteContext) {
  if (!isSameOriginRead(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  const authorization = await authorizeMember();
  if (authorization.error) return noStore(authorization.error);
  if (!hasExpectedUser(request, authorization.session.userId)) {
    return noStore(
      createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403)
    );
  }

  if ([...new URL(request.url).searchParams.keys()].length > 0) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid booking detail parameters."));
  }

  const { bookingCode } = await params;
  const parsedCode = BOOKING_CODE.safeParse(bookingCode);
  if (!(parsedCode.success && Number.isSafeInteger(parsedCode.data))) {
    return noStore(saleBookingNotFoundError());
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_sale_booking_detail", {
      p_booking_number: parsedCode.data,
    }),
    authorizeMember(),
  ]);
  if (recheck.error) return noStore(recheck.error);
  if (recheck.session.userId !== authorization.session.userId) {
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  }

  if (error) {
    return logDatabaseFailure(noStore(saleBookingRpcError(error.code, error.message, "get")), {
      error,
      method: request.method,
      route: "/api/sale-bookings/detail/[bookingCode]",
      userId: authorization.session.userId,
    });
  }
  // The RPC returns null for an unknown booking rather than raising.
  if (data === null) return noStore(saleBookingNotFoundError());

  const detail = saleBookingDetailSchema.safeParse(data);
  if (!detail.success) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("get")), {
      error: { message: "get_sale_booking_detail returned no usable body" },
      method: request.method,
      route: "/api/sale-bookings/detail/[bookingCode]",
      userId: authorization.session.userId,
    });
  }

  return noStore(createSuccessResponse(mapSaleBookingDetail(detail.data)));
}
