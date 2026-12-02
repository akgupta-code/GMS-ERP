import { after } from "next/server";
import { z } from "zod";
import { logDatabaseFailure } from "@/lib/api/log-database-error";
import { authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import {
  saleBookingNotFoundError,
  saleBookingRpcError,
  saleBookingUnavailableError,
} from "@/lib/api/sale-booking-errors";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import {
  type SaleBookingReadRow,
  saleBookingDraftToPayload,
  toSaleBookingOne,
  toSaleBookingSaved,
} from "@/lib/mappers/sale-booking";
import { sendApprovalNotification } from "@/lib/push/send-approval-notification";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { saleBookingSaveSchema } from "@/lib/validations/sale-booking-input";
import { versionSchema } from "@/lib/validations/version";

interface SaleBookingRouteContext {
  params: Promise<{ bookingId: string }>;
}

// A save carries the whole draft, so the cap is 4 MiB.
const MAX_BODY_BYTES = 4_194_304;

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

export async function GET(request: Request, { params }: SaleBookingRouteContext) {
  if (!isSameOriginRead(request))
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

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("get_sale_booking", { p_booking_id: bookingId });
  if (error) {
    return logDatabaseFailure(noStore(saleBookingRpcError(error.code, error.message, "get")), {
      error,
      method: request.method,
      route: "/api/sale-bookings/[bookingId]",
      userId: authorization.session.userId,
    });
  }
  // The RPC returns no row for an unknown booking rather than raising.
  if (!(data && data.length > 0)) return noStore(saleBookingNotFoundError());

  const booking = toSaleBookingOne(data[0] as SaleBookingReadRow);
  if (!booking) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("get")), {
      error: { message: "get_sale_booking returned no usable row" },
      method: request.method,
      route: "/api/sale-bookings/[bookingId]",
      userId: authorization.session.userId,
    });
  }
  return noStore(createSuccessResponse(booking));
}

export async function PATCH(request: Request, { params }: SaleBookingRouteContext) {
  if (!hasSameOrigin(request))
    return noStore(createErrorResponse("FORBIDDEN", "Not authorized.", 403));
  // Any active member may save; an employee's save is a proposal the database holds for review.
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
  const parsed = saleBookingSaveSchema.safeParse(body);
  if (!parsed.success)
    return noStore(
      createErrorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid booking.")
    );

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("save_sale_booking", {
    p_booking_id: bookingId,
    p_expected_revision: parsed.data.expectedRevision,
    p_payload: saleBookingDraftToPayload(parsed.data),
    p_request_id: null,
  });
  if (error) {
    return logDatabaseFailure(noStore(saleBookingRpcError(error.code, error.message, "save")), {
      error,
      method: request.method,
      route: "/api/sale-bookings/[bookingId]",
      userId: authorization.session.userId,
    });
  }

  const saved = toSaleBookingSaved(data?.[0]);
  if (!saved) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("save")), {
      error: { message: "save_sale_booking returned no usable row" },
      method: request.method,
      route: "/api/sale-bookings/[bookingId]",
      userId: authorization.session.userId,
    });
  }
  // Only an employee's edit becomes a proposal; an administrator's save and a create return false.
  if (saved.pendingChange) {
    after(() =>
      sendApprovalNotification({
        actingUserId: authorization.session.userId,
        bookingNumber: saved.bookingNumber,
        kind: "booking-change",
      })
    );
  }
  return noStore(createSuccessResponse(saved));
}

/**
 * Administrator only, active or cancelled. `delete_sale_booking` runs the same guard and leaf test as the table's
 * flag. The expected revision is sent as `?revision=N`, the booking's own concurrency token.
 */
export async function DELETE(request: Request, { params }: SaleBookingRouteContext) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return noStore(authorization.error);

  const { bookingId } = await params;
  if (!z.uuid().safeParse(bookingId).success) return noStore(saleBookingNotFoundError());

  const search = new URL(request.url).searchParams;
  const revisions = search.getAll("revision");
  if ([...search.keys()].some((key) => key !== "revision") || revisions.length !== 1) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected booking revision is required.")
    );
  }
  const revision = versionSchema.safeParse(revisions[0]);
  if (!revision.success) {
    return noStore(
      createErrorResponse("VALIDATION_ERROR", "An expected booking revision is required.")
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase.rpc("delete_sale_booking", {
    p_booking_id: bookingId,
    p_expected_revision: revision.data,
  });
  if (deleteError) {
    return logDatabaseFailure(
      noStore(saleBookingRpcError(deleteError.code, deleteError.message, "delete")),
      {
        error: deleteError,
        method: request.method,
        route: "/api/sale-bookings/[bookingId]",
        userId: authorization.session.userId,
      }
    );
  }
  return noStore(createSuccessResponse(null));
}
