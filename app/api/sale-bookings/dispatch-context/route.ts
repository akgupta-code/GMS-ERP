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
import type { FactoryRecord } from "@/lib/factory/data";
import { formRecords } from "@/lib/factory/form-context";
import { mapFactoryRecords } from "@/lib/mappers/factory-records";
import { type SaleBookingReadRow, toSaleBookingOne } from "@/lib/mappers/sale-booking";
import { canEditBooking } from "@/lib/sales/sale-bookings";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { SaleBookingFormContext } from "@/types/sale-bookings";

const BOOKING_NUMBER = /^[1-9]\d*$/;
const ROUTE = "/api/sale-bookings/dispatch-context";

const bodySchema = z.object({
  booking: z.record(z.string(), z.unknown()),
  booking_number: z.number().int().positive(),
  lots: z.array(
    z.object({
      lot_id: z.uuid(),
      lot_name: z.string(),
      lot_number: z.number().int().positive(),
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

/** The lot rows the dispatch form names; it reads a lot's label only, never its members. */
function lotRecords(rows: z.infer<typeof bodySchema>["lots"]): FactoryRecord[] {
  return rows.map((row) => {
    const id = `LOT-${row.lot_number}`;
    return {
      date: "",
      id,
      material: "",
      operation: { id, lines: [], selectedIds: [], values: { lotName: row.lot_name } },
      party: "",
      quantity: "0",
      related: "",
    };
  });
}

/**
 * The dispatch form's own read: the booking row and its lots, mapped into the same envelope the
 * booking form's read returns so the workspace handles both the same way. There is no candidate
 * list and no reservation set: the dispatch form never builds lot options.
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
    [...params.keys()].some((key) => key !== "booking") ||
    params.getAll("booking").length > 1 ||
    bookingText === null ||
    !(BOOKING_NUMBER.test(bookingText) && Number.isSafeInteger(Number(bookingText)))
  ) {
    return noStore(createErrorResponse("VALIDATION_ERROR", "Invalid dispatch form parameters."));
  }

  const supabase = await createServerSupabaseClient();
  const [{ data, error }, recheck] = await Promise.all([
    supabase.rpc("get_sale_booking_dispatch_context", {
      p_booking_number: Number(bookingText),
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
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  // The RPC returns null for an unknown booking rather than raising.
  if (data === null) return noStore(saleBookingNotFoundError());

  const body = bodySchema.safeParse(data);
  if (!body.success) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("get")), {
      error: { message: "get_sale_booking_dispatch_context returned no usable body" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }
  const row = body.data.booking as unknown as SaleBookingReadRow;
  const reference = `BKG-${body.data.booking_number}`;
  const source = toSaleBookingOne(row);
  // The booking row maps through the same list mapper the booking form's read uses, so both forms
  // see one client booking shape (its draft, dispatches and revision).
  const maps = mapFactoryRecords([], [], [], [], [], [], [], source === null ? [] : [source], []);
  const booking = maps.allRecords.bookings.find((item) => item.id === reference) ?? null;
  if (source === null || booking === null) {
    return logDatabaseFailure(noStore(saleBookingUnavailableError("get")), {
      error: { message: "get_sale_booking_dispatch_context returned an unusable booking row" },
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
  }

  const answer: SaleBookingFormContext = {
    booking,
    context: {
      edit: {
        canEdit: canEditBooking(booking),
        reference,
        target: { expectedVersion: row.revision, recordId: row.booking_id },
      },
      records: formRecords({
        lots: lotRecords(body.data.lots),
        slabs: [],
      }),
    },
    reservedSlabIds: [],
    writeIds: {
      lots: body.data.lots.map((lot) => ({ code: `LOT-${lot.lot_number}`, id: lot.lot_id })),
      slabs: source.selection.map((slab) => ({ code: slab.slabCode, id: slab.slabId })),
    },
  };
  return noStore(createSuccessResponse(answer));
}
